import type { DatabaseClient, Prisma, Purchase, PurchaseStatus, Resume, User } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type PurchaseRecord = Purchase & {
  resume: Pick<Resume, 'headline'>;
  employer: Pick<User, 'companyName'>;
};

export interface PurchaseListFilters {
  status?: PurchaseStatus;
  employerId?: string;
  ownerId?: string;
}

const purchaseInclude = {
  resume: { select: { headline: true } },
  employer: { select: { companyName: true } },
} satisfies Prisma.PurchaseInclude;

export function createPurchasesRepository(db: DatabaseClient) {
  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn, { isolationLevel: 'Serializable' });
    },

    async findById(id: string, tx?: Prisma.TransactionClient): Promise<PurchaseRecord | null> {
      return (tx ?? db).purchase.findUnique({ where: { id }, include: purchaseInclude });
    },

    async findByIdempotencyKey(key: string): Promise<PurchaseRecord | null> {
      return db.purchase.findUnique({ where: { idempotencyKey: key }, include: purchaseInclude });
    },

    async findActive(employerId: string, resumeId: string): Promise<Pick<Purchase, 'id'> | null> {
      return db.purchase.findFirst({
        where: { employerId, resumeId, status: { in: ['PAID', 'FREE'] } },
        select: { id: true },
      });
    },

    async findActiveResumeIds(employerId: string, resumeIds: string[]): Promise<string[]> {
      if (resumeIds.length === 0) return [];
      const purchases = await db.purchase.findMany({
        where: { employerId, resumeId: { in: resumeIds }, status: { in: ['PAID', 'FREE'] } },
        select: { resumeId: true },
      });
      return purchases.map((entry) => entry.resumeId);
    },

    async findPending(employerId: string, resumeId: string): Promise<PurchaseRecord | null> {
      return db.purchase.findFirst({
        where: { employerId, resumeId, status: 'PENDING' },
        include: purchaseInclude,
      });
    },

    async findByActiveKey(activeKey: string): Promise<Purchase | null> {
      return db.purchase.findUnique({ where: { activeKey } });
    },

    async countFree(employerId: string): Promise<number> {
      return db.purchase.count({
        where: { employerId, free: true, status: { not: 'REFUNDED' } },
      });
    },

    async countFreeInTx(tx: Prisma.TransactionClient, employerId: string): Promise<number> {
      return tx.purchase.count({
        where: { employerId, free: true, status: { not: 'REFUNDED' } },
      });
    },

    async list(
      filters: PurchaseListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; purchases: PurchaseRecord[] }> {
      const where: Prisma.PurchaseWhereInput = {
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.employerId ? { employerId: filters.employerId } : {}),
        ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      };
      const [total, purchases] = await Promise.all([
        db.purchase.count({ where }),
        db.purchase.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: purchaseInclude,
        }),
      ]);
      return { total, purchases };
    },

    async create(
      data: Prisma.PurchaseUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<PurchaseRecord> {
      return (tx ?? db).purchase.create({ data, include: purchaseInclude });
    },

    async update(
      id: string,
      data: Prisma.PurchaseUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<PurchaseRecord> {
      return (tx ?? db).purchase.update({ where: { id }, data, include: purchaseInclude });
    },

    async delete(id: string): Promise<void> {
      await db.purchase.delete({ where: { id } });
    },

    async sumOwnerSalesCents(ownerId: string): Promise<number> {
      const result = await db.purchase.aggregate({
        where: { ownerId, status: 'PAID' },
        _sum: { ownerShareCents: true },
      });
      return result._sum.ownerShareCents ?? 0;
    },

    async listPendingVerification(): Promise<number> {
      return db.purchase.count({ where: { status: 'PENDING' } });
    },

    async revenueSummary(): Promise<{
      grossCents: number;
      ownerShareCents: number;
      platformShareCents: number;
      paidPurchases: number;
    }> {
      const result = await db.purchase.aggregate({
        where: { status: 'PAID' },
        _sum: { amountCents: true, ownerShareCents: true, platformShareCents: true },
        _count: { _all: true },
      });
      return {
        grossCents: result._sum.amountCents ?? 0,
        ownerShareCents: result._sum.ownerShareCents ?? 0,
        platformShareCents: result._sum.platformShareCents ?? 0,
        paidPurchases: result._count._all,
      };
    },
  };
}

export type PurchasesRepository = ReturnType<typeof createPurchasesRepository>;
