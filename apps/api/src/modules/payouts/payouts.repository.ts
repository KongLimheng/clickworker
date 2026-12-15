import type { DatabaseClient, PayoutRequest, Prisma } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type PayoutRequestUpdateInput = Prisma.PayoutRequestUpdateInput;

export interface AdminPayoutRecord extends PayoutRequest {
  processedBy: { id: string; name: string | null } | null;
  receipt: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  } | null;
}

export interface AdminPayoutListFilters {
  status?: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED';
  userId?: string;
}

export function createPayoutsRepository(db: DatabaseClient) {
  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },

    async findById(id: string, tx?: Prisma.TransactionClient): Promise<PayoutRequest | null> {
      return (tx ?? db).payoutRequest.findUnique({ where: { id } });
    },

    async findByIdempotencyKey(key: string): Promise<PayoutRequest | null> {
      return db.payoutRequest.findUnique({ where: { idempotencyKey: key } });
    },

    async findPendingForUser(
      userId: string,
      tx?: Prisma.TransactionClient,
    ): Promise<Pick<PayoutRequest, 'id' | 'status'> | null> {
      return (tx ?? db).payoutRequest.findFirst({
        where: { userId, status: { in: ['PENDING', 'APPROVED'] } },
        select: { id: true, status: true },
      });
    },

    async create(
      data: Prisma.PayoutRequestUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<PayoutRequest> {
      return (tx ?? db).payoutRequest.create({ data });
    },

    async update(
      id: string,
      data: Prisma.PayoutRequestUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<PayoutRequest> {
      return (tx ?? db).payoutRequest.update({ where: { id }, data });
    },

    async delete(id: string): Promise<void> {
      await db.payoutRequest.delete({ where: { id } });
    },

    async listByUser(
      userId: string,
      filters: { status?: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' },
      pagination: Pagination,
    ): Promise<{ total: number; payouts: PayoutRequest[] }> {
      const where: Prisma.PayoutRequestWhereInput = {
        userId,
        ...(filters.status ? { status: filters.status } : {}),
      };
      const [total, payouts] = await Promise.all([
        db.payoutRequest.count({ where }),
        db.payoutRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
      ]);
      return { total, payouts };
    },

    async listRecentByUser(userId: string, take = 50): Promise<PayoutRequest[]> {
      return db.payoutRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take,
      });
    },

    async sumCommittedCents(userId: string): Promise<number> {
      const result = await db.payoutRequest.aggregate({
        where: { userId, status: { not: 'REJECTED' } },
        _sum: { amountCents: true },
      });
      return result._sum.amountCents ?? 0;
    },

    async listForAdmin(
      filters: AdminPayoutListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; payouts: AdminPayoutRecord[] }> {
      const where: Prisma.PayoutRequestWhereInput = {
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.userId ? { userId: filters.userId } : {}),
      };
      const [total, payouts] = await Promise.all([
        db.payoutRequest.count({ where }),
        db.payoutRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: {
            processedBy: { select: { id: true, name: true } },
            receipt: { select: { id: true, originalName: true, mimeType: true, size: true } },
          },
        }),
      ]);
      return { total, payouts };
    },

    async stats(): Promise<{
      pendingCount: number;
      pendingAmountCents: number;
      paidAmountCents: number;
    }> {
      const [pending, paid] = await Promise.all([
        db.payoutRequest.aggregate({
          where: { status: { in: ['PENDING', 'APPROVED'] } },
          _sum: { amountCents: true },
          _count: { _all: true },
        }),
        db.payoutRequest.aggregate({
          where: { status: 'PAID' },
          _sum: { amountCents: true },
        }),
      ]);
      return {
        pendingCount: pending._count._all,
        pendingAmountCents: pending._sum.amountCents ?? 0,
        paidAmountCents: paid._sum.amountCents ?? 0,
      };
    },
  };
}

export type PayoutsRepository = ReturnType<typeof createPayoutsRepository>;
