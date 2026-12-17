import type { PayoutDto } from '@repo/contracts';
import type { AppConfig } from '@repo/config';
import type { z } from 'zod';
import type {
  RequestPayoutRequestSchema,
  AdminUpdatePayoutRequestSchema,
  AdminPayoutListQuerySchema,
  PayoutListQuerySchema,
} from '@repo/contracts';

import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import type { UsersService } from '../users/users.service.js';
import type { PayoutRequestUpdateInput, PayoutsRepository } from './payouts.repository.js';
import { serializeAdminPayout, serializePayout } from './payouts.serializer.js';

export interface PayoutsServiceDeps {
  repo: PayoutsRepository;
  users: UsersService;
  resumes: ResumesService;
  purchases: PurchasesService;
  uploads: UploadsService;
  audit: AuditService;
  config: AppConfig;
}

type RequestInput = z.infer<typeof RequestPayoutRequestSchema>;
type AdminUpdateInput = z.infer<typeof AdminUpdatePayoutRequestSchema>;

export function createPayoutsService({
  repo,
  users,
  resumes,
  purchases,
  uploads,
  audit,
  config,
}: PayoutsServiceDeps) {
  async function earningsFor(userId: string) {
    const [publishedResumes, salesCents, committedCents, requests] = await Promise.all([
      resumes.countPublishedByOwner(userId),
      purchases.ownerSalesCents(userId),
      repo.sumCommittedCents(userId),
      repo.listRecentByUser(userId, 50),
    ]);

    const rewardCents = publishedResumes * config.RESUME_REWARD_CENTS;
    const totalCents = rewardCents + salesCents;
    const availableCents = Math.max(0, totalCents - committedCents);
    const pending = requests.find((request) => request.status === 'PENDING' || request.status === 'APPROVED');

    return {
      cents: { rewardCents, salesCents, totalCents, committedCents, availableCents },
      summary: {
        publishedResumes,
        rewardEarnings: rewardCents / 100,
        salesEarnings: salesCents / 100,
        totalEarned: totalCents / 100,
        committed: committedCents / 100,
        available: availableCents / 100,
        minimumPayout: config.PAYOUT_MIN_CENTS / 100,
        pendingRequest: pending ? serializePayout(pending) : null,
        requests: requests.map(serializePayout),
      },
    };
  }

  return {
    async getEarnings(actor: Actor): Promise<{
      earnings: Awaited<ReturnType<typeof earningsFor>>['summary'];
      payoutProfile: {
        bankName: string | null;
        accountName: string | null;
        accountNumber: string | null;
        hasKhqr: boolean;
        khqrUrl: string | null;
      };
    }> {
      const user = await users.getById(actor.id);
      if (user.role !== 'SEEKER' && user.role !== 'ADMIN') {
        throw new ForbiddenError('Earnings are available to job seeker accounts', 'SEEKER_ONLY');
      }
      const { summary } = await earningsFor(user.id);
      return {
        earnings: summary,
        payoutProfile: {
          bankName: user.bankName,
          accountName: user.bankAccountName,
          accountNumber: user.bankAccountNumber,
          hasKhqr: Boolean(user.bankKhqrUrl),
          khqrUrl: user.bankKhqrUrl,
        },
      };
    },

    async listMine(
      actor: Actor,
      filters: z.infer<typeof PayoutListQuerySchema>,
      page: { page: number; limit: number },
    ): Promise<{ data: PayoutDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, payouts } = await repo.listByUser(
        actor.id,
        filters.status ? { status: filters.status } : {},
        toPagination(page),
      );
      return {
        data: payouts.map(serializePayout),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async request(
      actor: Actor,
      input: RequestInput,
      idempotencyKey: string | undefined,
      context: AuditContext,
    ): Promise<{ payout: PayoutDto; earnings: Awaited<ReturnType<typeof earningsFor>>['summary'] }> {
      const user = await users.getById(actor.id);

      if (idempotencyKey) {
        const replayed = await repo.findByIdempotencyKey(idempotencyKey);
        if (replayed) {
          if (replayed.userId !== actor.id) {
            throw new ConflictError(
              'This Idempotency-Key was already used for a different request',
              'IDEMPOTENCY_KEY_CONFLICT',
            );
          }
          const { summary } = await earningsFor(actor.id);
          return { payout: serializePayout(replayed), earnings: summary };
        }
      }

      const pending = await repo.findPendingForUser(actor.id);
      if (pending) {
        throw new ValidationError('You already have a payout request in progress', 'PAYOUT_PENDING');
      }

      const amountCents = Math.round(input.amount * 100);
      if (amountCents < config.PAYOUT_MIN_CENTS) {
        throw new ValidationError(
          `Minimum payout is $${(config.PAYOUT_MIN_CENTS / 100).toFixed(2)}`,
          'PAYOUT_BELOW_MINIMUM',
        );
      }

      const bankName = input.bankName ?? user.bankName;
      const accountName = input.accountName ?? user.bankAccountName;
      const accountNumber = input.accountNumber ?? user.bankAccountNumber;
      const khqrUrl = input.khqrUrl ?? user.bankKhqrUrl;
      if (!khqrUrl && !(bankName && accountName && accountNumber)) {
        throw new ValidationError(
          'Add your bank account or KHQR image before requesting a payout',
          'PAYOUT_METHOD_REQUIRED',
        );
      }

      const { cents, summary } = await earningsFor(actor.id);
      if (amountCents > cents.availableCents) {
        throw new ValidationError(
          `You can withdraw up to $${summary.available.toFixed(2)} right now`,
          'PAYOUT_EXCEEDS_AVAILABLE',
          { available: summary.available },
        );
      }

      const payout = await repo.transaction(async (tx) => {
        const again = await repo.findPendingForUser(actor.id, tx);
        if (again) {
          throw new ValidationError('You already have a payout request in progress', 'PAYOUT_PENDING');
        }
        const created = await repo.create(
          {
            userId: actor.id,
            userName: user.name ?? user.email ?? user.phone ?? 'Job Seeker',
            amountCents,
            resumeCount: summary.publishedResumes,
            status: 'PENDING',
            activeKey: `pending:${actor.id}`,
            ...(idempotencyKey ? { idempotencyKey } : {}),
            bankName,
            accountName,
            accountNumber,
            hasKhqr: Boolean(khqrUrl),
            khqrUrl,
          },
          tx,
        );
        await users.updatePayoutProfile(
          actor.id,
          {
            bankName,
            bankAccountName: accountName,
            bankAccountNumber: accountNumber,
            bankKhqrUrl: khqrUrl,
          },
          tx,
        );
        return created;
      });

      await audit.record({
        action: 'PAYOUT_REQUESTED',
        entityType: 'PayoutRequest',
        entityId: payout.id,
        metadata: { amountCents, method: khqrUrl ? 'KHQR' : (bankName ?? 'BANK') },
        context,
      });

      const { summary: nextSummary } = await earningsFor(actor.id);
      return { payout: serializePayout(payout), earnings: nextSummary };
    },

    async cancel(actor: Actor, id: string, context: AuditContext): Promise<void> {
      const payout = await repo.findById(id);
      if (!payout) throw new NotFoundError('Payout request not found');
      if (payout.userId !== actor.id) {
        throw new ForbiddenError('You can only cancel your own payout request', 'PAYOUT_FORBIDDEN');
      }
      if (payout.status !== 'PENDING') {
        throw new ValidationError('Only pending payout requests can be cancelled', 'PAYOUT_NOT_PENDING');
      }
      await repo.delete(id);
      await audit.record({
        action: 'PAYOUT_CANCELLED',
        entityType: 'PayoutRequest',
        entityId: id,
        context,
      });
    },

    async get(actor: Actor, id: string): Promise<PayoutDto> {
      const payout = await repo.findById(id);
      if (!payout) throw new NotFoundError('Payout request not found');
      if (payout.userId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You do not have access to this payout', 'PAYOUT_FORBIDDEN');
      }
      return serializePayout(payout);
    },

    /** Owner of the payout that uses this file as its receipt, if any. */
    async receiptOwnerId(fileId: string): Promise<string | null> {
      const payout = await repo.findByReceiptFileId(fileId);
      return payout?.userId ?? null;
    },

    async adminList(query: z.infer<typeof AdminPayoutListQuerySchema>): Promise<{
      data: ReturnType<typeof serializeAdminPayout>[];
      meta: ReturnType<typeof paginationMeta>;
    }> {
      const { total, payouts } = await repo.listForAdmin(
        {
          ...(query.status ? { status: query.status } : {}),
          ...(query.userId ? { userId: query.userId } : {}),
        },
        toPagination(query),
      );
      return {
        data: payouts.map(serializeAdminPayout),
        meta: paginationMeta(total, query.page, query.limit),
      };
    },

    async adminUpdate(
      actorId: string,
      id: string,
      input: AdminUpdateInput,
      context: AuditContext,
    ): Promise<PayoutDto> {
      if (!input.status && input.receiptFileId === undefined) {
        throw new BadRequestError('Provide a status or a receipt file');
      }
      const payout = await repo.findById(id);
      if (!payout) throw new NotFoundError('Payout request not found');
      if (payout.status === 'PAID' || payout.status === 'REJECTED') {
        throw new ValidationError('This payout request is already finalized', 'PAYOUT_FINALIZED');
      }
      if (input.status === 'REJECTED' && !input.rejectionReason) {
        throw new ValidationError('Add a reason so the seeker knows what to fix', 'REASON_REQUIRED');
      }
      if (input.receiptFileId) {
        const exists = await uploads.exists(input.receiptFileId);
        if (!exists) throw new NotFoundError('Receipt file not found');
      }

      const data: PayoutRequestUpdateInput = {
        ...(input.status ? { status: input.status } : {}),
        ...(input.status === 'REJECTED'
          ? { activeKey: null, rejectionReason: input.rejectionReason ?? null }
          : {}),
        ...(input.status === 'PAID' ? { activeKey: null } : {}),
        ...(input.receiptFileId !== undefined ? { receiptFileId: input.receiptFileId } : {}),
        ...(input.status ? { processedById: actorId, processedAt: new Date() } : {}),
      };
      const updated = await repo.update(id, data);

      await audit.record({
        action: input.status ? `PAYOUT_${input.status}` : 'PAYOUT_RECEIPT_UPLOADED',
        entityType: 'PayoutRequest',
        entityId: id,
        metadata: {
          previousStatus: payout.status,
          amountCents: payout.amountCents,
          userId: payout.userId,
          rejectionReason: input.rejectionReason ?? null,
        },
        context,
      });
      return serializePayout(updated);
    },

    async stats() {
      const stats = await repo.stats();
      return {
        pendingCount: stats.pendingCount,
        pendingAmount: stats.pendingAmountCents / 100,
        paidAmount: stats.paidAmountCents / 100,
      };
    },

    serialize: serializePayout,
  };
}

export type PayoutsService = ReturnType<typeof createPayoutsService>;
