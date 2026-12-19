import { randomUUID } from 'node:crypto';

import {
  calculateResumePrice,
  type PaymentStatus,
  type PurchaseDto,
  type PurchaseStatus,
  type ResumeQuote,
  type UserRole as Role,
} from '@repo/contracts';
import type { AppConfig } from '@repo/config';

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { AuditService } from '../audit/audit.service.js';
import type { ResumeEntity as Resume } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import { serializePurchase } from './purchases.serializer.js';
import type { PurchaseRecord, PurchasesRepository } from './purchases.repository.js';

type PurchaseTx = NonNullable<Parameters<PurchasesRepository['findResumePrice']>[1]>;

export interface ResumeLookup {
  getRecord(id: string): Promise<Resume>;
}

/** Fields needed to price a resume from the contract helper or the registry. */
export interface ResumePriceSource {
  id: string;
  ownerId: string;
  headline: string;
  category: string;
  yearsExperience: number;
  skills: readonly string[];
  languages: readonly string[];
}

export interface PaymentInstructions {
  reference: string | null;
  paymentId: string | null;
  status: PaymentStatus | null;
  expiresAt: string | null;
  amount: number;
  currency: string;
  checkoutUrl: string | null;
  khqrImageUrl: string | null;
  instructions: string[];
}

export interface PurchasesServiceDeps {
  repo: PurchasesRepository;
  users: UsersService;
  resumes: ResumeLookup;
  audit: AuditService;
  config: AppConfig;
}

export function splitUnlockAmount(
  amountCents: number,
  ownerSharePercent: number,
): { ownerShareCents: number; platformShareCents: number } {
  const ownerShareCents = Math.round((amountCents * ownerSharePercent) / 100);
  return { ownerShareCents, platformShareCents: amountCents - ownerShareCents };
}

function paymentRef(resumeId: string, employerId: string): string {
  const resumePart = resumeId
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(-6);
  const employerPart = employerId
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(-4);
  return `CW-${resumePart}-${employerPart}`;
}

function calculatedPriceCents(resume: ResumePriceSource): number {
  return Math.round(calculateResumePrice(resume).total * 100);
}

export function createPurchasesService({ repo, users, resumes, audit, config }: PurchasesServiceDeps) {
  const paymentExpiryMs = config.PAYMENT_EXPIRY_HOURS * 60 * 60 * 1000;

  function expiresAtFrom(now: Date): Date {
    return new Date(now.getTime() + paymentExpiryMs);
  }

  function paymentInstructions(purchase: PurchaseRecord): PaymentInstructions {
    const payment = purchase.payment;
    const reference = payment?.ref ?? purchase.paymentRef;
    return {
      reference,
      paymentId: payment?.id ?? purchase.paymentId,
      status: payment?.status ?? null,
      expiresAt: payment ? payment.expiresAt.toISOString() : null,
      amount: purchase.amountCents / 100,
      currency: 'USD',
      checkoutUrl: null,
      khqrImageUrl: config.PAYMENT_KHQR_IMAGE_URL ?? null,
      instructions: [
        'Open ABA, ACLEDA, Wing or any KHQR-supported banking app.',
        `Scan the Clickworker KHQR and pay $${(purchase.amountCents / 100).toFixed(2)}.`,
        `Put ${reference ?? 'your reference'} in the payment note, then confirm with the transaction ID from your receipt.`,
      ],
    };
  }

  async function allocatePaymentRef(baseRef: string): Promise<string> {
    if (!(await repo.findPaymentByRef(baseRef))) return baseRef;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase();
      const candidate = `${baseRef}-${suffix}`;
      if (!(await repo.findPaymentByRef(candidate))) return candidate;
    }
    throw new ConflictError('Could not allocate a payment reference', 'PAYMENT_REF_CONFLICT');
  }

  async function ensureResumePrice(
    tx: PurchaseTx,
    resume: ResumePriceSource,
    priceCents: number,
  ): Promise<void> {
    const existing = await repo.findResumePrice(resume.id, tx);
    if (!existing) {
      await repo.upsertResumePrice({ resumeId: resume.id, ownerId: resume.ownerId, priceCents }, tx);
    }
  }

  async function resolvedPriceCents(resume: ResumePriceSource): Promise<number> {
    const registered = await repo.findResumePrice(resume.id);
    return registered ? registered.priceCents : calculatedPriceCents(resume);
  }

  async function purchasableResume(resumeId: string, employerId: string): Promise<Resume> {
    const resume = await resumes.getRecord(resumeId);
    if (!resume.published || resume.approval !== 'APPROVED' || resume.status === 'INACTIVE') {
      throw new NotFoundError('Resume not found');
    }
    if (resume.ownerId === employerId) {
      throw new ValidationError('You cannot unlock your own resume', 'OWN_RESUME');
    }
    return resume;
  }

  async function freeUnlocksLeftFor(employerId: string): Promise<number> {
    const allowance = await users.getFreeResumeAllowance(employerId);
    const used = await repo.countFree(employerId);
    return Math.max(0, allowance - used);
  }

  async function checkIdempotencyKey(
    key: string | undefined,
    employerId: string,
    resumeId: string,
  ): Promise<PurchaseRecord | null> {
    if (!key) return null;
    const existing = await repo.findByIdempotencyKey(key);
    if (!existing) return null;
    if (existing.employerId !== employerId || existing.resumeId !== resumeId) {
      throw new ConflictError(
        'This Idempotency-Key was already used for a different request',
        'IDEMPOTENCY_KEY_CONFLICT',
      );
    }
    return existing;
  }

  async function activate(purchaseId: string, txnId: string | null): Promise<PurchaseRecord> {
    const current = await repo.findById(purchaseId);
    if (!current) throw new NotFoundError('Purchase not found');
    if (current.status === 'PAID' || current.status === 'FREE') return current;
    if (current.status !== 'PENDING') {
      throw new ConflictError('This purchase can no longer be confirmed', 'PURCHASE_NOT_PENDING');
    }

    const payment = current.payment;
    if (!payment) {
      // Legacy pending purchases created before srv_payments have no payment row.
      return repo.update(current.id, {
        status: 'PAID',
        activeKey: null,
        verifiedAt: new Date(),
        txnId: txnId ?? current.txnId,
      });
    }

    const now = new Date();
    if (payment.status === 'EXPIRED' || (payment.status === 'PENDING' && payment.expiresAt <= now)) {
      if (payment.status === 'PENDING') {
        await repo.updatePayment(payment.id, { status: 'EXPIRED' });
      }
      throw new ConflictError(
        'This payment has expired. Start a new payment to unlock the resume.',
        'PAYMENT_EXPIRED',
      );
    }
    if (payment.status !== 'PENDING' && payment.status !== 'PAID') {
      throw new ConflictError('This payment can no longer be confirmed', 'PURCHASE_NOT_PENDING');
    }

    if (txnId) {
      const existingTxn = await repo.findPaymentByTxnId(txnId);
      if (existingTxn && existingTxn.id !== payment.id) {
        throw new ConflictError('This transaction ID was already used', 'TXN_ID_IN_USE');
      }
    }

    const nextTxnId = txnId ?? payment.txnId ?? current.txnId;
    return repo.transaction(async (tx) => {
      if (payment.status === 'PENDING') {
        await repo.updatePayment(payment.id, { status: 'PAID', ...(txnId ? { txnId } : {}) }, tx);
      }
      return repo.update(
        current.id,
        {
          status: 'PAID',
          activeKey: null,
          verifiedAt: now,
          txnId: nextTxnId,
        },
        tx,
      );
    });
  }

  return {
    freeUnlocksLeft: freeUnlocksLeftFor,

    async registerResumePrice(resume: ResumePriceSource): Promise<number> {
      const priceCents = calculatedPriceCents(resume);
      await repo.upsertResumePrice({
        resumeId: resume.id,
        ownerId: resume.ownerId,
        priceCents,
      });
      return priceCents;
    },

    async resumePriceCents(resumeId: string): Promise<number | null> {
      const registered = await repo.findResumePrice(resumeId);
      return registered ? registered.priceCents : null;
    },

    async expirePendingPayments(
      now = new Date(),
    ): Promise<{ expiredPayments: number; closedPurchases: number }> {
      return repo.transaction(async (tx) => {
        const expired = await repo.findExpiredPendingPayments(now, tx);
        const ids = expired.map((payment) => payment.id);
        if (ids.length === 0) return { expiredPayments: 0, closedPurchases: 0 };
        const expiredPayments = await repo.markPaymentsExpired(ids, tx);
        const closedPurchases = await repo.closePendingPurchasesForPayments(ids, tx);
        return { expiredPayments, closedPurchases };
      });
    },

    async unlockSet(employerId: string, resumeIds: string[]): Promise<Set<string>> {
      const unlocked = await repo.findActiveResumeIds(employerId, resumeIds);
      return new Set(unlocked);
    },

    async hasActiveUnlock(employerId: string, resumeId: string): Promise<boolean> {
      return Boolean(await repo.findActive(employerId, resumeId));
    },

    async hasAnyActiveUnlock(employerId: string, resumeIds: string[]): Promise<boolean> {
      const unlocked = await repo.findActiveResumeIds(employerId, resumeIds);
      return unlocked.length > 0;
    },

    async hasPending(employerId: string, resumeId: string): Promise<boolean> {
      return Boolean(await repo.findPending(employerId, resumeId));
    },

    async quote(resumeId: string, employerId: string): Promise<ResumeQuote> {
      const [resume, active, pending, freeLeft, registered] = await Promise.all([
        resumes.getRecord(resumeId),
        repo.findActive(employerId, resumeId),
        repo.findPending(employerId, resumeId),
        freeUnlocksLeftFor(employerId),
        repo.findResumePrice(resumeId),
      ]);
      const price = calculateResumePrice(resume);
      const priceCents = registered ? registered.priceCents : Math.round(price.total * 100);
      return {
        total: priceCents / 100,
        priceCents,
        breakdown: price.parts,
        freeUnlocksLeft: freeLeft,
        hasPurchased: Boolean(active),
        pendingPayment: Boolean(pending),
      };
    },

    async createFree(
      employerId: string,
      resumeId: string,
      idempotencyKey: string | undefined,
      context: AuditContext,
    ): Promise<{ purchase: PurchaseDto; freeUnlocksLeft: number }> {
      const resume = await purchasableResume(resumeId, employerId);
      const replayed = await checkIdempotencyKey(idempotencyKey, employerId, resume.id);
      if (replayed) {
        return {
          purchase: serializePurchase(replayed),
          freeUnlocksLeft: await freeUnlocksLeftFor(employerId),
        };
      }
      if (await repo.findActive(employerId, resume.id)) {
        throw new ConflictError('You have already unlocked this resume', 'ALREADY_UNLOCKED');
      }

      const allowance = await users.getFreeResumeAllowance(employerId);
      const listPriceCents = await resolvedPriceCents(resume);

      const purchase = await repo.transaction(async (tx) => {
        const used = await repo.countFreeInTx(tx, employerId);
        if (allowance - used < 1) {
          throw new ValidationError(
            'You have used all free unlocks. Pay with KHQR to unlock more resumes.',
            'NO_FREE_UNLOCKS',
          );
        }
        return repo.create(
          {
            resumeId: resume.id,
            employerId,
            ownerId: resume.ownerId,
            amountCents: 0,
            listPriceCents,
            ownerShareCents: 0,
            platformShareCents: 0,
            status: 'FREE',
            free: true,
            activeKey: `free:${employerId}:${resume.id}`,
            ...(idempotencyKey ? { idempotencyKey } : {}),
            verifiedAt: new Date(),
          },
          tx,
        );
      });

      await audit.record({
        action: 'RESUME_UNLOCKED_FREE',
        entityType: 'Purchase',
        entityId: purchase.id,
        metadata: { resumeId: resume.id, listPriceCents },
        context,
      });
      return {
        purchase: serializePurchase(purchase),
        freeUnlocksLeft: await freeUnlocksLeftFor(employerId),
      };
    },

    async createKhqr(
      employerId: string,
      resumeId: string,
      idempotencyKey: string | undefined,
      context: AuditContext,
    ): Promise<{ purchase: PurchaseDto; payment: PaymentInstructions; message?: string }> {
      const resume = await purchasableResume(resumeId, employerId);
      const replayed = await checkIdempotencyKey(idempotencyKey, employerId, resume.id);
      if (replayed) {
        return { purchase: serializePurchase(replayed), payment: paymentInstructions(replayed) };
      }
      if (await repo.findActive(employerId, resume.id)) {
        throw new ConflictError('You have already unlocked this resume', 'ALREADY_UNLOCKED');
      }

      const amountCents = await resolvedPriceCents(resume);
      const shares = splitUnlockAmount(amountCents, config.OWNER_SHARE_PERCENT);
      const pendingKey = `pending:${employerId}:${resume.id}`;
      const now = new Date();

      const existingPending = await repo.findByActiveKey(pendingKey);
      let purchase: PurchaseRecord;
      if (existingPending) {
        const pending = await repo.findById(existingPending.id);
        if (!pending) throw new NotFoundError('Purchase not found');
        const activePayment = pending.payment;
        const reusable =
          activePayment !== null &&
          activePayment.status === 'PENDING' &&
          activePayment.expiresAt > now &&
          activePayment.amountCents === amountCents;

        if (reusable && activePayment) {
          purchase = await repo.transaction(async (tx) => {
            await ensureResumePrice(tx, resume, amountCents);
            return repo.update(
              pending.id,
              {
                amountCents,
                listPriceCents: amountCents,
                ...shares,
                paymentRef: activePayment.ref,
              },
              tx,
            );
          });
        } else {
          // Reissue a fresh Payment for a pending Purchase whose Payment is missing,
          // expired, or was created for a different price (e.g. after backfill).
          const ref = await allocatePaymentRef(paymentRef(resume.id, employerId));
          const expiresAt = expiresAtFrom(now);
          purchase = await repo.transaction(async (tx) => {
            await ensureResumePrice(tx, resume, amountCents);
            if (activePayment && activePayment.status === 'PENDING') {
              await repo.updatePayment(activePayment.id, { status: 'EXPIRED' }, tx);
            }
            const payment = await repo.createPayment(
              {
                ref,
                employerId,
                resumeId: resume.id,
                amountCents,
                status: 'PENDING',
                expiresAt,
              },
              tx,
            );
            return repo.update(
              pending.id,
              {
                amountCents,
                listPriceCents: amountCents,
                ...shares,
                paymentId: payment.id,
                paymentRef: ref,
              },
              tx,
            );
          });
        }
      } else {
        const ref = await allocatePaymentRef(paymentRef(resume.id, employerId));
        const expiresAt = expiresAtFrom(now);
        purchase = await repo.transaction(async (tx) => {
          await ensureResumePrice(tx, resume, amountCents);
          const payment = await repo.createPayment(
            {
              ref,
              employerId,
              resumeId: resume.id,
              amountCents,
              status: 'PENDING',
              expiresAt,
            },
            tx,
          );
          return repo.create(
            {
              resumeId: resume.id,
              employerId,
              ownerId: resume.ownerId,
              amountCents,
              listPriceCents: amountCents,
              ...shares,
              status: 'PENDING',
              free: false,
              activeKey: pendingKey,
              paymentId: payment.id,
              paymentRef: ref,
              ...(idempotencyKey ? { idempotencyKey } : {}),
            },
            tx,
          );
        });
      }

      if (config.PAYMENTS_AUTO_VERIFY) {
        try {
          purchase = await activate(purchase.id, `DEV-${Date.now().toString(36).toUpperCase()}`);
        } catch (error) {
          const paymentId = purchase.paymentId;
          await repo.delete(purchase.id).catch(() => undefined);
          if (paymentId) {
            await repo.updatePayment(paymentId, { status: 'FAILED' }).catch(() => undefined);
          }
          throw error;
        }
      }

      await audit.record({
        action: config.PAYMENTS_AUTO_VERIFY ? 'RESUME_UNLOCKED_PAID' : 'PURCHASE_CREATED',
        entityType: 'Purchase',
        entityId: purchase.id,
        metadata: { resumeId: resume.id, amountCents, autoVerified: config.PAYMENTS_AUTO_VERIFY },
        context,
      });
      return {
        purchase: serializePurchase(purchase),
        payment: paymentInstructions(purchase),
        ...(config.PAYMENTS_AUTO_VERIFY
          ? { message: 'Development mode: payment auto-verified and the resume is unlocked.' }
          : {}),
      };
    },

    async confirm(
      employerId: string,
      purchaseId: string,
      txnId: string,
      context: AuditContext,
    ): Promise<PurchaseRecord> {
      const purchase = await repo.findById(purchaseId);
      if (!purchase) throw new NotFoundError('Purchase not found');
      if (purchase.employerId !== employerId) {
        throw new ForbiddenError('You can only confirm your own purchases', 'PURCHASE_FORBIDDEN');
      }
      const activated = await activate(purchase.id, txnId);
      await audit.record({
        action: 'PURCHASE_CONFIRMED',
        entityType: 'Purchase',
        entityId: purchase.id,
        metadata: { txnId },
        context,
      });
      return activated;
    },

    async cancel(employerId: string, purchaseId: string, context: AuditContext): Promise<void> {
      const purchase = await repo.findById(purchaseId);
      if (!purchase) throw new NotFoundError('Purchase not found');
      if (purchase.employerId !== employerId) {
        throw new ForbiddenError('You can only cancel your own purchases', 'PURCHASE_FORBIDDEN');
      }
      if (purchase.status !== 'PENDING') {
        throw new ValidationError('Only pending purchases can be cancelled', 'PURCHASE_NOT_PENDING');
      }
      await repo.transaction(async (tx) => {
        if (purchase.payment && purchase.payment.status === 'PENDING') {
          await repo.updatePayment(purchase.payment.id, { status: 'EXPIRED' }, tx);
        }
        await repo.delete(purchase.id, tx);
      });
      await audit.record({
        action: 'PURCHASE_CANCELLED',
        entityType: 'Purchase',
        entityId: purchaseId,
        context,
      });
    },

    async list(
      actor: { id: string; role: Role },
      filters: { status?: PurchaseStatus; employerId?: string; ownerId?: string },
      page: { page: number; limit: number },
    ): Promise<{ data: PurchaseDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const scoped = {
        ...filters,
        ...(actor.role === 'EMPLOYER' ? { employerId: actor.id } : {}),
        ...(actor.role === 'SEEKER' ? { ownerId: actor.id } : {}),
        ...(actor.role === 'ADMIN'
          ? {
              ...(filters.employerId ? { employerId: filters.employerId } : {}),
              ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
            }
          : {}),
      };
      const { total, purchases } = await repo.list(scoped, toPagination(page));
      return {
        data: purchases.map(serializePurchase),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async get(actor: { id: string; role: Role }, purchaseId: string): Promise<PurchaseRecord> {
      const purchase = await repo.findById(purchaseId);
      if (!purchase) throw new NotFoundError('Purchase not found');
      if (actor.role !== 'ADMIN' && purchase.employerId !== actor.id && purchase.ownerId !== actor.id) {
        throw new ForbiddenError('You do not have access to this purchase', 'PURCHASE_FORBIDDEN');
      }
      return purchase;
    },

    async adminVerify(purchaseId: string, txnId: string | null): Promise<PurchaseRecord> {
      return activate(purchaseId, txnId);
    },

    async adminRefund(purchaseId: string, _reason: string): Promise<PurchaseRecord> {
      const purchase = await repo.findById(purchaseId);
      if (!purchase) throw new NotFoundError('Purchase not found');
      if (purchase.status === 'REFUNDED') {
        throw new ConflictError('This purchase was already refunded', 'ALREADY_REFUNDED');
      }
      return repo.transaction(async (tx) => {
        if (purchase.paymentId) {
          await repo.updatePayment(purchase.paymentId, { status: 'REFUNDED' }, tx);
        }
        return repo.update(
          purchase.id,
          {
            status: 'REFUNDED',
            activeKey: null,
            refundedAt: new Date(),
          },
          tx,
        );
      });
    },

    async ownerSalesCents(ownerId: string): Promise<number> {
      return repo.sumOwnerSalesCents(ownerId);
    },

    async pendingVerificationCount(): Promise<number> {
      return repo.listPendingVerification();
    },

    async stats() {
      const [revenue, pendingVerification] = await Promise.all([
        repo.revenueSummary(),
        repo.listPendingVerification(),
      ]);
      return {
        gross: revenue.grossCents / 100,
        ownerShare: revenue.ownerShareCents / 100,
        platformShare: revenue.platformShareCents / 100,
        paidPurchases: revenue.paidPurchases,
        pendingVerification,
      };
    },

    serialize: serializePurchase,
    splitUnlockAmount: (amountCents: number) => splitUnlockAmount(amountCents, config.OWNER_SHARE_PERCENT),
  };
}

export type PurchasesService = ReturnType<typeof createPurchasesService>;
