import type { DatabaseClient, FileAsset, FileKind, Prisma } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type FileRecord = FileAsset;

export function createUploadsRepository(db: DatabaseClient) {
  return {
    async create(data: Prisma.FileAssetUncheckedCreateInput): Promise<FileRecord> {
      return db.fileAsset.create({ data });
    },

    async findById(id: string): Promise<FileRecord | null> {
      return db.fileAsset.findUnique({ where: { id } });
    },

    async delete(id: string): Promise<void> {
      await db.fileAsset.delete({ where: { id } });
    },

    async listMine(
      ownerId: string,
      filters: { kind?: FileKind },
      pagination: Pagination,
    ): Promise<{ total: number; files: FileRecord[] }> {
      const where: Prisma.FileAssetWhereInput = {
        ownerId,
        ...(filters.kind ? { kind: filters.kind } : {}),
      };
      const [total, files] = await Promise.all([
        db.fileAsset.count({ where }),
        db.fileAsset.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
      ]);
      return { total, files };
    },
  };
}

export type UploadsRepository = ReturnType<typeof createUploadsRepository>;
