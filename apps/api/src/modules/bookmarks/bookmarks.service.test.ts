import { describe, expect, it, vi } from 'vitest';

import type { Actor } from '../../shared/types.js';
import { fake } from '../../test/helpers/fakes.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import { createBookmarksService } from './bookmarks.service.js';
import type { BookmarksRepository } from './bookmarks.repository.js';

const employer: Actor = { id: 'employer-1', role: 'EMPLOYER' };
type ResumeRecord = Awaited<ReturnType<ResumesService['getRecord']>>;
type BookmarkRecord = NonNullable<Awaited<ReturnType<BookmarksRepository['findOne']>>>;

function resumeRecord(overrides: Partial<ResumeRecord> = {}): ResumeRecord {
  return {
    ...fake<ResumeRecord>({
      id: 'resume-1',
      ownerId: 'seeker-1',
      published: true,
      approval: 'APPROVED',
      status: 'AVAILABLE',
    }),
    ...overrides,
  };
}

function setup(options: { unlocked?: boolean; resume?: ResumeRecord | null } = {}) {
  const upsert = vi.fn(async () => undefined);
  const remove = vi.fn(async () => undefined);
  const findOne = vi.fn<BookmarksRepository['findOne']>(async () => null);
  const repo = fake<BookmarksRepository>({ upsert, remove, findOne });
  const record = options.resume === undefined ? resumeRecord() : options.resume;
  const getRecord = vi.fn<ResumesService['getRecord']>(async () => {
    if (!record) throw new Error('unexpected getRecord');
    return record;
  });
  const resumes = fake<ResumesService>({ getRecord });
  const hasActiveUnlock = vi.fn(async () => options.unlocked ?? false);
  const quote = vi.fn<PurchasesService['quote']>(async () =>
    fake<Awaited<ReturnType<PurchasesService['quote']>>>({ total: 4.5 }),
  );
  const purchases = fake<PurchasesService>({ hasActiveUnlock, quote });
  const service = createBookmarksService({ repo, resumes, purchases });
  return { service, upsert, remove, findOne, hasActiveUnlock, quote };
}

describe('bookmarks service', () => {
  it('rejects bookmarking a resume the employer has not unlocked', async () => {
    const { service, upsert, hasActiveUnlock } = setup({ unlocked: false });

    await expect(service.bookmark(employer, 'resume-1')).rejects.toMatchObject({
      code: 'RESUME_LOCKED',
      statusCode: 403,
    });
    expect(hasActiveUnlock).toHaveBeenCalledWith('employer-1', 'resume-1');
    expect(upsert).not.toHaveBeenCalled();
  });

  it('bookmarks a published, approved resume once it is unlocked', async () => {
    const { service, upsert } = setup({ unlocked: true });

    await service.bookmark(employer, 'resume-1');

    expect(upsert).toHaveBeenCalledWith('employer-1', 'resume-1');
  });

  it('returns 404 when bookmarking an unpublished resume', async () => {
    const { service, upsert } = setup({
      unlocked: true,
      resume: resumeRecord({ published: false }),
    });

    await expect(service.bookmark(employer, 'resume-1')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      statusCode: 404,
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it('keeps unbookmarking idempotent without a lock check', async () => {
    const { service, remove, hasActiveUnlock } = setup();

    await service.unbookmark(employer, 'resume-1');

    expect(remove).toHaveBeenCalledWith('employer-1', 'resume-1');
    expect(hasActiveUnlock).not.toHaveBeenCalled();
  });

  it('reports bookmark status together with unlock state and quote', async () => {
    const { service, findOne, hasActiveUnlock, quote } = setup({ unlocked: true });
    findOne.mockResolvedValueOnce(fake<BookmarkRecord>({ id: 'bookmark-1' }));

    const status = await service.status(employer, 'resume-1');

    expect(status.bookmarked).toBe(true);
    expect(status.unlocked).toBe(true);
    expect(status.quote.total).toBe(4.5);
    expect(hasActiveUnlock).toHaveBeenCalledWith('employer-1', 'resume-1');
    expect(quote).toHaveBeenCalledWith('resume-1', 'employer-1');
  });
});
