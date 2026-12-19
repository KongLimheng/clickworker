/**
 * L20 ERD redesign backfill (run after `prisma migrate deploy`).
 *
 * - Registers a ResumePrice for every existing Resume using the contract price helper.
 * - Creates a Payment for every existing non-free Purchase that carries a paymentRef or
 *   txnId, then links Purchase.paymentId. Already-past PENDING purchases are stored as
 *   EXPIRED so the expiry job does not need to process stale attempts.
 * - FREE purchases stay without a Payment.
 *
 * The whole run is one transaction and is idempotent: existing ResumePrice rows are skipped
 * and Purchases that already have paymentId are never processed again.
 *
 * Run with: npm run backfill:erd -w @repo/db
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { calculateResumePrice, type PaymentStatus } from '@repo/contracts';
import dotenv from 'dotenv';

import { createPrisma } from '../src/index.js';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '../../..');

for (const file of [path.resolve(SCRIPT_DIR, '../.env'), path.join(REPO_ROOT, '.env')]) {
  dotenv.config({ path: file, quiet: true });
}

/** Must match the payment expiry window used by the API/worker (L22). */
const PAYMENT_EXPIRY_MS = 24 * 60 * 60 * 1000;
const RESUME_BATCH_SIZE = 500;

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required to run the ERD backfill');

const prisma = createPrisma(databaseUrl);

interface BackfillCounts {
  resumesScanned: number;
  pricesCreated: number;
  freePurchasesSkipped: number;
  alreadyLinkedPurchases: number;
  purchasesScanned: number;
  purchasesSkippedNoReference: number;
  paymentsCreated: number;
  pendingMarkedExpired: number;
  refsDeduplicated: number;
  txnIdsDropped: number;
}

async function backfill(now: Date): Promise<BackfillCounts> {
  const counts: BackfillCounts = {
    resumesScanned: 0,
    pricesCreated: 0,
    freePurchasesSkipped: 0,
    alreadyLinkedPurchases: 0,
    purchasesScanned: 0,
    purchasesSkippedNoReference: 0,
    paymentsCreated: 0,
    pendingMarkedExpired: 0,
    refsDeduplicated: 0,
    txnIdsDropped: 0,
  };

  return prisma.$transaction(
    async (tx) => {
      let cursor: string | undefined;
      for (;;) {
        const resumes = await tx.resume.findMany({
          select: {
            id: true,
            ownerId: true,
            headline: true,
            category: true,
            yearsExperience: true,
            skills: true,
            languages: true,
          },
          orderBy: { id: 'asc' },
          take: RESUME_BATCH_SIZE,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        if (resumes.length === 0) break;

        const rows = resumes.map((resume) => ({
          resumeId: resume.id,
          ownerId: resume.ownerId,
          priceCents: Math.round(calculateResumePrice(resume).total * 100),
        }));
        const created = await tx.resumePrice.createMany({ data: rows, skipDuplicates: true });
        counts.resumesScanned += resumes.length;
        counts.pricesCreated += created.count;

        const lastId = resumes[resumes.length - 1]?.id;
        if (!lastId || resumes.length < RESUME_BATCH_SIZE) break;
        cursor = lastId;
      }

      const existingPayments = await tx.payment.findMany({ select: { ref: true, txnId: true } });
      const usedRefs = new Set(existingPayments.map((payment) => payment.ref));
      const usedTxnIds = new Set(
        existingPayments.flatMap((payment) => (payment.txnId ? [payment.txnId] : [])),
      );

      counts.freePurchasesSkipped = await tx.purchase.count({
        where: { paymentId: null, OR: [{ status: 'FREE' }, { free: true }] },
      });
      counts.alreadyLinkedPurchases = await tx.purchase.count({
        where: { paymentId: { not: null } },
      });

      const purchases = await tx.purchase.findMany({
        where: { paymentId: null, free: false, status: { in: ['PENDING', 'PAID', 'REFUNDED'] } },
        select: {
          id: true,
          resumeId: true,
          employerId: true,
          amountCents: true,
          status: true,
          paymentRef: true,
          txnId: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      counts.purchasesScanned = purchases.length;

      for (const purchase of purchases) {
        const rawRef = purchase.paymentRef?.trim() ?? '';
        const rawTxnId = purchase.txnId?.trim() ?? '';
        if (!rawRef && !rawTxnId) {
          counts.purchasesSkippedNoReference += 1;
          continue;
        }

        const expiresAt = new Date(purchase.createdAt.getTime() + PAYMENT_EXPIRY_MS);
        const baseRef = rawRef || `migrated-${purchase.id}`;
        let ref = baseRef;
        if (usedRefs.has(ref)) {
          counts.refsDeduplicated += 1;
          const shortId = purchase.id.replaceAll('-', '').slice(0, 8);
          ref = `${baseRef}-${shortId}`;
          let suffix = 2;
          while (usedRefs.has(ref)) {
            ref = `${baseRef}-${shortId}-${suffix}`;
            suffix += 1;
          }
        }

        let txnId: string | null = rawTxnId || null;
        if (txnId && usedTxnIds.has(txnId)) {
          counts.txnIdsDropped += 1;
          txnId = null;
        }

        let status: PaymentStatus;
        if (purchase.status === 'PAID') status = 'PAID';
        else if (purchase.status === 'REFUNDED') status = 'REFUNDED';
        else if (expiresAt.getTime() <= now.getTime()) {
          status = 'EXPIRED';
          counts.pendingMarkedExpired += 1;
        } else status = 'PENDING';

        const payment = await tx.payment.create({
          data: {
            ref,
            employerId: purchase.employerId,
            resumeId: purchase.resumeId,
            amountCents: purchase.amountCents,
            status,
            txnId,
            expiresAt,
            createdAt: purchase.createdAt,
          },
          select: { id: true },
        });
        await tx.purchase.update({
          where: { id: purchase.id },
          data: { paymentId: payment.id },
        });

        usedRefs.add(ref);
        if (txnId) usedTxnIds.add(txnId);
        counts.paymentsCreated += 1;
      }

      return counts;
    },
    { timeout: 300_000 },
  );
}

async function main(): Promise<void> {
  const counts = await backfill(new Date());
  process.stdout.write(`ERD backfill complete: ${JSON.stringify(counts)}\n`);
}

main()
  .catch((error: unknown) => {
    process.stderr.write(
      `ERD backfill failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
