import type { DatabaseClient, PayoutRequest, Prisma } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type PayoutRequestUpdateInput = Prisma.PayoutRequestUpdateInput;

export const payoutInclude = {
  receipt: { select: { id: true, originalName: true, mimeType: true, size: true } },
} satisfies Prisma.PayoutRequestInclude;

export type PayoutRecord = Prisma.PayoutRequestGetPayload<{ include: typeof payoutInclude }>;

export interface AdminPayoutRecord extends PayoutRecord {
  processedBy: { id: string; name: string | null } | null;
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

    async findById(id: string, tx?: Prisma.TransactionClient): Promise<PayoutRecord | null> {
      return (tx ?? db).payoutRequest.findUnique({ where: { id }, include: payoutInclude });
    },

    async findByIdempotencyKey(key: string): Promise<PayoutRecord | null> {
      return db.payoutRequest.findUnique({ where: { idempotencyKey: key }, include: payoutInclude });
    },

    async findByReceiptFileId(fileId: string): Promise<{ userId: string } | null> {
      return db.payoutRequest.findFirst({
        where: { receiptFileId: fileId },
        select: { userId: true },
      });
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
    ): Promise<PayoutRecord> {
      return (tx ?? db).payoutRequest.create({ data, include: payoutInclude });
    },

    async update(
      id: string,
      data: Prisma.PayoutRequestUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<PayoutRecord> {
      return (tx ?? db).payoutRequest.update({ where: { id }, data, include: payoutInclude });
    },

    async delete(id: string): Promise<void> {
      await db.payoutRequest.delete({ where: { id } });
    },

    async listByUser(
      userId: string,
      filters: { status?: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' },
      pagination: Pagination,
    ): Promise<{ total: number; payouts: PayoutRecord[] }> {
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
          include: payoutInclude,
        }),
      ]);
      return { total, payouts };
    },

    async listRecentByUser(userId: string, take = 50): Promise<PayoutRecord[]> {
      return db.payoutRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take,
        include: payoutInclude,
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
            ...payoutInclude,
            processedBy: { select: { id: true, name: true } },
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
