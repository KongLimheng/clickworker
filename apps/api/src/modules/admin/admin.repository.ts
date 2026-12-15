import type { DatabaseClient, Prisma, User as PrismaUser } from '@repo/db';

export type AdminServiceUser = PrismaUser;

/**
 * Admin orchestration spans modules that each own their tables. This repository
 * only exposes the transaction boundary; all reads and writes still go through
 * the owning module's service.
 */
export function createAdminRepository(db: DatabaseClient) {
  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },
  };
}

export type AdminRepository = ReturnType<typeof createAdminRepository>;
