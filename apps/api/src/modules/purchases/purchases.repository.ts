import type {
  DatabaseClient,
  Payment,
  Prisma,
  Purchase,
  PurchaseStatus,
  Resume,
  ResumePrice,
  User,
} from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type PurchaseRecord = Purchase & {
  resume: Pick<Resume, 'headline'>;
  employer: Pick<User, 'companyName'>;
  payment: Payment | null;
};

export interface PurchaseListFilters {
  status?: PurchaseStatus;
  employerId?: string;
  ownerId?: string;
}

export interface ResumePriceUpsertInput {
  resumeId: string;
  ownerId: string;
  priceCents: number;
}

const purchaseInclude = {
  resume: { select: { headline: true } },
  employer: { select: { companyName: true } },
  payment: true,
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
      data: Prisma.PurchaseUncheckedUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<PurchaseRecord> {
      return (tx ?? db).purchase.update({ where: { id }, data, include: purchaseInclude });
    },

    async delete(id: string, tx?: Prisma.TransactionClient): Promise<void> {
      await (tx ?? db).purchase.delete({ where: { id } });
    },

    async findPaymentByRef(ref: string): Promise<Payment | null> {
      return db.payment.findUnique({ where: { ref } });
    },

    async findPaymentByTxnId(txnId: string): Promise<Payment | null> {
      return db.payment.findUnique({ where: { txnId } });
    },

    async createPayment(
      data: Prisma.PaymentUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<Payment> {
      return (tx ?? db).payment.create({ data });
    },

    async updatePayment(
      id: string,
      data: Prisma.PaymentUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<Payment> {
      return (tx ?? db).payment.update({ where: { id }, data });
    },

    async deletePayment(id: string, tx?: Prisma.TransactionClient): Promise<void> {
      await (tx ?? db).payment.delete({ where: { id } });
    },

    async findResumePrice(resumeId: string, tx?: Prisma.TransactionClient): Promise<ResumePrice | null> {
      return (tx ?? db).resumePrice.findUnique({ where: { resumeId } });
    },

    async upsertResumePrice(
      data: ResumePriceUpsertInput,
      tx?: Prisma.TransactionClient,
    ): Promise<ResumePrice> {
      return (tx ?? db).resumePrice.upsert({
        where: { resumeId: data.resumeId },
        update: { ownerId: data.ownerId, priceCents: data.priceCents },
        create: data,
      });
    },

    async findExpiredPendingPayments(now: Date, tx?: Prisma.TransactionClient): Promise<Payment[]> {
      return (tx ?? db).payment.findMany({
        where: { status: 'PENDING', expiresAt: { lte: now } },
      });
    },

    async markPaymentsExpired(ids: string[], tx: Prisma.TransactionClient): Promise<number> {
      if (ids.length === 0) return 0;
      const result = await tx.payment.updateMany({
        where: { id: { in: ids }, status: 'PENDING' },
        data: { status: 'EXPIRED' },
      });
      return result.count;
    },

    async closePendingPurchasesForPayments(ids: string[], tx: Prisma.TransactionClient): Promise<number> {
      if (ids.length === 0) return 0;
      const result = await tx.purchase.deleteMany({
        where: { paymentId: { in: ids }, status: 'PENDING' },
      });
      return result.count;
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
