import type { DatabaseClient, Prisma, Selection } from '@repo/db';

export type SelectionRecord = Selection;
export type SelectionUpdateInput = Prisma.SelectionUncheckedUpdateInput;

export function createSelectionsRepository(db: DatabaseClient) {
  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },

    async listByEmployer(employerId: string): Promise<Selection[]> {
      return db.selection.findMany({
        where: { employerId },
        orderBy: { createdAt: 'desc' },
      });
    },

    async findById(id: string, tx?: Prisma.TransactionClient): Promise<Selection | null> {
      return (tx ?? db).selection.findUnique({ where: { id } });
    },

    async findByEmployerResume(employerId: string, resumeId: string): Promise<Selection | null> {
      return db.selection.findUnique({
        where: { employerId_resumeId: { employerId, resumeId } },
      });
    },

    async create(data: Prisma.SelectionUncheckedCreateInput): Promise<Selection> {
      return db.selection.create({ data });
    },

    async update(id: string, data: SelectionUpdateInput, tx?: Prisma.TransactionClient): Promise<Selection> {
      return (tx ?? db).selection.update({ where: { id }, data });
    },

    async delete(id: string, tx?: Prisma.TransactionClient): Promise<void> {
      await (tx ?? db).selection.delete({ where: { id } });
    },
  };
}

export type SelectionsRepository = ReturnType<typeof createSelectionsRepository>;
