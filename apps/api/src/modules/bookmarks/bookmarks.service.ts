import type { ResumeDto } from '@repo/contracts';

import { ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { paginationMeta, toPagination } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { BookmarksRepository } from './bookmarks.repository.js';

export interface BookmarksServiceDeps {
  repo: BookmarksRepository;
  resumes: ResumesService;
  purchases: PurchasesService;
}

export function createBookmarksService({ repo, resumes, purchases }: BookmarksServiceDeps) {
  return {
    async list(
      actor: Actor,
      filters: { q?: string },
      page: { page: number; limit: number },
    ): Promise<{
      data: Array<ResumeDto & { bookmarkedAt: string }>;
      meta: ReturnType<typeof paginationMeta>;
    }> {
      const { total, bookmarks } = await repo.list(actor.id, filters, toPagination(page));
      const resumeIds = bookmarks.map((bookmark) => bookmark.resumeId);
      const records = await resumes.getRecordsByIds(resumeIds);
      const recordById = new Map(records.map((record) => [record.id, record]));
      const [unlocked, freeLeft] = await Promise.all([
        purchases.unlockSet(actor.id, resumeIds),
        purchases.freeUnlocksLeft(actor.id),
      ]);

      const data = bookmarks.flatMap((bookmark) => {
        const record = recordById.get(bookmark.resumeId);
        if (!record) return [];
        return [
          {
            ...resumes.serialize(record, {
              id: actor.id,
              role: 'EMPLOYER',
              unlocked: unlocked.has(record.id),
              freeUnlocksLeft: freeLeft,
            }),
            bookmarkedAt: bookmark.createdAt.toISOString(),
          },
        ];
      });

      return { data, meta: paginationMeta(total, page.page, page.limit) };
    },

    async bookmark(actor: Actor, resumeId: string): Promise<void> {
      const resume = await resumes.getRecord(resumeId);
      if (!resume.published || resume.approval !== 'APPROVED' || resume.status === 'INACTIVE') {
        throw new NotFoundError('Resume not found');
      }
      if (!(await purchases.hasActiveUnlock(actor.id, resumeId))) {
        throw new ForbiddenError('Unlock this resume before bookmarking it', 'RESUME_LOCKED');
      }
      await repo.upsert(actor.id, resumeId);
    },

    async unbookmark(actor: Actor, resumeId: string): Promise<void> {
      await repo.remove(actor.id, resumeId);
    },

    async status(actor: Actor, resumeId: string) {
      const resume = await resumes.getRecord(resumeId);
      if (!resume.published || resume.approval !== 'APPROVED' || resume.status === 'INACTIVE') {
        throw new NotFoundError('Resume not found');
      }
      const [bookmark, unlocked, quote] = await Promise.all([
        repo.findOne(actor.id, resumeId),
        purchases.hasActiveUnlock(actor.id, resumeId),
        purchases.quote(resumeId, actor.id),
      ]);
      return {
        bookmarked: Boolean(bookmark),
        unlocked,
        quote,
      };
    },
  };
}

export type BookmarksService = ReturnType<typeof createBookmarksService>;
