import type { BookmarkedResume, DatabaseClient, Prisma } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export function createBookmarksRepository(db: DatabaseClient) {
  return {
    async list(
      employerId: string,
      filters: { q?: string },
      pagination: Pagination,
    ): Promise<{ total: number; bookmarks: BookmarkedResume[] }> {
      const resumeFilter: Prisma.ResumeWhereInput = {
        published: true,
        approval: 'APPROVED',
        status: { not: 'INACTIVE' },
        ...(filters.q
          ? {
              OR: [
                { headline: { contains: filters.q, mode: 'insensitive' } },
                { applicantName: { contains: filters.q, mode: 'insensitive' } },
                { skills: { has: filters.q } },
              ],
            }
          : {}),
      };
      const where: Prisma.BookmarkedResumeWhereInput = {
        userId: employerId,
        resume: resumeFilter,
      };
      const [total, bookmarks] = await Promise.all([
        db.bookmarkedResume.count({ where }),
        db.bookmarkedResume.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
      ]);
      return { total, bookmarks };
    },

    async findOne(employerId: string, resumeId: string): Promise<BookmarkedResume | null> {
      return db.bookmarkedResume.findUnique({
        where: { userId_resumeId: { userId: employerId, resumeId } },
      });
    },

    async upsert(employerId: string, resumeId: string): Promise<void> {
      await db.bookmarkedResume.upsert({
        where: { userId_resumeId: { userId: employerId, resumeId } },
        update: {},
        create: { userId: employerId, resumeId },
      });
    },

    async remove(employerId: string, resumeId: string): Promise<void> {
      await db.bookmarkedResume.deleteMany({ where: { userId: employerId, resumeId } });
    },
  };
}

export type BookmarksRepository = ReturnType<typeof createBookmarksRepository>;
