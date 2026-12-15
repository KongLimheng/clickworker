import {
  APPLICATION_STAGES,
  type AdminJobDto,
  type AdminStats,
  type AdminUserDto,
  type AuditLogDto,
  type JobDto,
  type PurchaseDto,
  type ResumeDto,
} from '@repo/contracts';
import type { z } from 'zod';
import type {
  AdminAuditListQuerySchema,
  AdminJobListQuerySchema,
  AdminPurchaseListQuerySchema,
  AdminResumeListQuerySchema,
  AdminUpdateJobRequestSchema,
  AdminUpdateUserRequestSchema,
  AdminUserListQuerySchema,
} from '@repo/contracts';

import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { ApplicationsService } from '../applications/applications.service.js';
import type { AuditService } from '../audit/audit.service.js';
import type { AdminServiceUser as User } from './admin.repository.js';
import type { AuthService } from '../auth/auth.service.js';
import type { JobsService } from '../jobs/jobs.service.js';
import type { PayoutsService } from '../payouts/payouts.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import { serializeUser } from '../users/users.serializer.js';
import type { UsersService } from '../users/users.service.js';
import type { AdminRepository } from './admin.repository.js';

export interface AdminServiceDeps {
  repo: AdminRepository;
  users: UsersService;
  jobs: JobsService;
  resumes: ResumesService;
  applications: ApplicationsService;
  purchases: PurchasesService;
  payouts: PayoutsService;
  audit: AuditService;
  auth: AuthService;
}

export function createAdminService({
  repo,
  users,
  jobs,
  resumes,
  applications,
  purchases,
  payouts,
  audit,
  auth,
}: AdminServiceDeps) {
  function serializeAdminUser(
    user: User & { _count: { jobs: number; resumes: number; applications: number } },
  ): AdminUserDto {
    return {
      ...serializeUser(user, { includePrivate: true }),
      counts: user._count,
    };
  }

  return {
    async stats(): Promise<AdminStats> {
      const [userCounts, jobCounts, resumeCounts, applicationCounts, purchaseStats, payoutStats] =
        await Promise.all([
          users.counts(),
          jobs.stats(),
          resumes.countStats(),
          applications.counts(),
          purchases.stats(),
          payouts.stats(),
        ]);
      return {
        users: userCounts,
        jobs: jobCounts,
        resumes: resumeCounts,
        applications: applicationCounts,
        revenue: {
          gross: purchaseStats.gross,
          ownerShare: purchaseStats.ownerShare,
          platformShare: purchaseStats.platformShare,
          paidPurchases: purchaseStats.paidPurchases,
        },
        payouts: {
          pendingCount: payoutStats.pendingCount,
          pendingAmount: payoutStats.pendingAmount,
          paidAmount: payoutStats.paidAmount,
        },
        purchases: { pendingVerification: purchaseStats.pendingVerification },
        stages: [...APPLICATION_STAGES],
        generatedAt: new Date().toISOString(),
      };
    },

    async listUsers(
      query: z.infer<typeof AdminUserListQuerySchema>,
    ): Promise<{ data: AdminUserDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, users: rows } = await users.listForAdmin(
        {
          ...(query.role ? { role: query.role } : {}),
          ...(query.status ? { status: query.status } : {}),
          ...(query.q ? { q: query.q } : {}),
        },
        query,
      );
      return {
        data: rows.map(serializeAdminUser),
        meta: paginationMeta(total, query.page, query.limit),
      };
    },

    async updateUser(
      actorId: string,
      userId: string,
      input: z.infer<typeof AdminUpdateUserRequestSchema>,
      context: AuditContext,
    ): Promise<{ user: ReturnType<typeof serializeUser> }> {
      const result = await repo.transaction(async (tx) => {
        const updated = await users.adminUpdate(actorId, userId, input, tx);
        if (updated.suspended) {
          await auth.revokeAllSessions(userId, tx);
          await jobs.unpublishAllByEmployer(userId, tx);
          await resumes.unpublishAllByOwner(userId, tx);
        }
        return updated;
      });

      await audit.record({
        action: input.status === 'SUSPENDED' ? 'ADMIN_USER_SUSPENDED' : 'ADMIN_USER_UPDATED',
        entityType: 'User',
        entityId: userId,
        metadata: {
          ...(input.status ? { status: input.status } : {}),
          ...(input.role ? { role: input.role } : {}),
        },
        context,
      });
      return { user: serializeUser(result.user, { includePrivate: true }) };
    },

    async listJobs(
      query: z.infer<typeof AdminJobListQuerySchema>,
    ): Promise<{ data: AdminJobDto[]; meta: ReturnType<typeof paginationMeta> }> {
      return jobs.listForAdmin(
        {
          ...(query.status ? { status: query.status } : {}),
          ...(query.q ? { q: query.q } : {}),
          ...(query.employerId ? { employerId: query.employerId } : {}),
        },
        query,
      );
    },

    async updateJob(
      id: string,
      input: z.infer<typeof AdminUpdateJobRequestSchema>,
      context: AuditContext,
    ): Promise<JobDto> {
      const previous = await jobs.getRecord(id);
      const updated = await jobs.adminUpdate(id, {
        ...(input.status ? { status: input.status } : {}),
        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
      });
      await audit.record({
        action: 'ADMIN_JOB_UPDATED',
        entityType: 'Job',
        entityId: id,
        metadata: {
          ...(input.status ? { status: input.status } : {}),
          ...(input.expiresAt !== undefined
            ? { expiresAt: input.expiresAt ? input.expiresAt.toISOString() : null }
            : {}),
          previousStatus: previous.status,
        },
        context,
      });
      return jobs.serialize(updated);
    },

    async listResumes(
      query: z.infer<typeof AdminResumeListQuerySchema>,
    ): Promise<{ data: ResumeDto[]; meta: ReturnType<typeof paginationMeta> }> {
      return resumes.listForAdmin(
        {
          ...(query.approval ? { approval: query.approval } : {}),
          ...(query.published ? { published: query.published === 'true' } : {}),
          ...(query.q ? { q: query.q } : {}),
        },
        query,
      );
    },

    async approveResume(
      adminId: string,
      id: string,
      note: string | null | undefined,
      context: AuditContext,
    ): Promise<ResumeDto> {
      return resumes.approve(adminId, id, note, context);
    },

    async rejectResume(adminId: string, id: string, note: string, context: AuditContext): Promise<ResumeDto> {
      return resumes.reject(adminId, id, note, context);
    },

    async listPurchases(
      query: z.infer<typeof AdminPurchaseListQuerySchema>,
    ): Promise<{ data: PurchaseDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const actor: Actor = { id: 'admin', role: 'ADMIN' };
      return purchases.list(
        actor,
        {
          ...(query.status ? { status: query.status } : {}),
          ...(query.employerId ? { employerId: query.employerId } : {}),
        },
        query,
      );
    },

    async verifyPurchase(id: string, txnId: string | null, context: AuditContext): Promise<PurchaseDto> {
      const purchase = await purchases.adminVerify(id, txnId);
      await audit.record({
        action: 'PURCHASE_VERIFIED_BY_ADMIN',
        entityType: 'Purchase',
        entityId: id,
        metadata: { txnId },
        context,
      });
      return purchases.serialize(purchase);
    },

    async refundPurchase(id: string, reason: string, context: AuditContext): Promise<PurchaseDto> {
      const purchase = await purchases.adminRefund(id, reason);
      await audit.record({
        action: 'PURCHASE_REFUNDED',
        entityType: 'Purchase',
        entityId: id,
        metadata: {
          reason,
          amountCents: purchase.amountCents,
          employerId: purchase.employerId,
        },
        context,
      });
      return purchases.serialize(purchase);
    },

    async listAuditLogs(
      query: z.infer<typeof AdminAuditListQuerySchema>,
    ): Promise<{ data: AuditLogDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, logs } = await audit.list(
        {
          ...(query.action ? { action: query.action } : {}),
          ...(query.actorId ? { actorId: query.actorId } : {}),
          ...(query.entityType ? { entityType: query.entityType } : {}),
          ...(query.entityId ? { entityId: query.entityId } : {}),
          ...(query.from ? { from: query.from } : {}),
          ...(query.to ? { to: query.to } : {}),
        },
        toPagination(query),
      );
      return {
        data: logs.map((log) => ({
          id: log.id,
          actorId: log.actorId,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          metadata: log.metadata ?? null,
          ip: log.ip,
          userAgent: log.userAgent,
          requestId: log.requestId,
          createdAt: log.createdAt.toISOString(),
          actor: log.actor,
        })),
        meta: paginationMeta(total, query.page, query.limit),
      };
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
