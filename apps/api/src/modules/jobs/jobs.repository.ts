import type { DatabaseClient, Job, JobStatus, JobType, Prisma, User } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type JobEntity = Job;

const DAY_MS = 86_400_000;

export interface JobListFilters {
  q?: string;
  category?: string;
  type?: JobType;
  location?: string;
  employerId?: string;
  minSalary?: number;
  maxSalary?: number;
  sort: 'newest' | 'salary' | 'popular';
}

export interface MyJobsFilters {
  status?: JobStatus;
  q?: string;
}

export interface AdminJobFilters {
  status?: JobStatus;
  q?: string;
  employerId?: string;
}

export type AdminJobRecord = Job & {
  employer: Pick<User, 'id' | 'contactName' | 'email' | 'status'>;
  _count: { applications: number };
};

function publicWhere(filters: JobListFilters): Prisma.JobWhereInput {
  const now = new Date();
  const and: Prisma.JobWhereInput[] = [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }];
  if (filters.q) {
    and.push({
      OR: [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { companyName: { contains: filters.q, mode: 'insensitive' } },
        { description: { contains: filters.q, mode: 'insensitive' } },
        { category: { contains: filters.q, mode: 'insensitive' } },
      ],
    });
  }

  return {
    status: 'PUBLISHED',
    AND: and,
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.location ? { location: { contains: filters.location, mode: 'insensitive' } } : {}),
    ...(filters.employerId ? { employerId: filters.employerId } : {}),
    ...(filters.minSalary != null ? { salaryMax: { gte: filters.minSalary } } : {}),
    ...(filters.maxSalary != null ? { salaryMin: { lte: filters.maxSalary } } : {}),
  };
}

function orderBy(sort: JobListFilters['sort']): Prisma.JobOrderByWithRelationInput[] {
  if (sort === 'salary') {
    return [{ salaryMax: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];
  }
  if (sort === 'popular') return [{ views: 'desc' }, { createdAt: 'desc' }];
  return [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];
}

export function createJobsRepository(db: DatabaseClient) {
  return {
    async listPublic(
      filters: JobListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; jobs: Job[] }> {
      const where = publicWhere(filters);
      const [total, jobs] = await Promise.all([
        db.job.count({ where }),
        db.job.findMany({
          where,
          orderBy: orderBy(filters.sort),
          skip: pagination.skip,
          take: pagination.take,
        }),
      ]);
      return { total, jobs };
    },

    async listMine(
      employerId: string,
      filters: MyJobsFilters,
      pagination: Pagination,
    ): Promise<{ total: number; jobs: Job[] }> {
      const where: Prisma.JobWhereInput = {
        employerId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: 'insensitive' } },
                { description: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [total, jobs] = await Promise.all([
        db.job.count({ where }),
        db.job.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
      ]);
      return { total, jobs };
    },

    async findById(id: string, tx?: Prisma.TransactionClient): Promise<Job | null> {
      return (tx ?? db).job.findUnique({ where: { id } });
    },

    async create(data: Prisma.JobUncheckedCreateInput): Promise<Job> {
      return db.job.create({ data });
    },

    async update(id: string, data: Prisma.JobUpdateInput, tx?: Prisma.TransactionClient): Promise<Job> {
      return (tx ?? db).job.update({ where: { id }, data });
    },

    async incrementViews(id: string): Promise<void> {
      await db.job.update({ where: { id }, data: { views: { increment: 1 } } });
    },

    async unpublishAllByEmployer(employerId: string, tx?: Prisma.TransactionClient): Promise<number> {
      const result = await (tx ?? db).job.updateMany({
        where: { employerId, status: 'PUBLISHED' },
        data: { status: 'UNPUBLISHED' },
      });
      return result.count;
    },

    async countPublishedByEmployer(employerId: string): Promise<number> {
      return db.job.count({ where: { employerId, status: 'PUBLISHED' } });
    },

    async save(userId: string, jobId: string): Promise<void> {
      await db.savedJob.upsert({
        where: { userId_jobId: { userId, jobId } },
        update: {},
        create: { userId, jobId },
      });
    },

    async unsave(userId: string, jobId: string): Promise<void> {
      await db.savedJob.deleteMany({ where: { userId, jobId } });
    },

    async listSaved(userId: string, pagination: Pagination): Promise<{ total: number; jobs: Job[] }> {
      const where: Prisma.SavedJobWhereInput = { userId };
      const [total, saved] = await Promise.all([
        db.savedJob.count({ where }),
        db.savedJob.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: { job: true },
        }),
      ]);
      return { total, jobs: saved.map((entry) => entry.job) };
    },

    async savedJobIds(userId: string, jobIds: string[]): Promise<Set<string>> {
      if (jobIds.length === 0) return new Set();
      const saved = await db.savedJob.findMany({
        where: { userId, jobId: { in: jobIds } },
        select: { jobId: true },
      });
      return new Set(saved.map((entry) => entry.jobId));
    },

    async appliedJobIds(userId: string, jobIds: string[]): Promise<Set<string>> {
      if (jobIds.length === 0) return new Set();
      const applications = await db.application.findMany({
        where: { seekerId: userId, jobId: { in: jobIds } },
        select: { jobId: true },
      });
      return new Set(applications.map((entry) => entry.jobId));
    },

    async listExpired(limit = 500): Promise<Job[]> {
      return db.job.findMany({
        where: { status: 'PUBLISHED', expiresAt: { lte: new Date() } },
        take: limit,
      });
    },

    async expirePublished(now = new Date()): Promise<number> {
      const result = await db.job.updateMany({
        where: { status: 'PUBLISHED', expiresAt: { lte: now } },
        data: { status: 'EXPIRED' },
      });
      return result.count;
    },

    /** Used by the worker to extend seeded deadlines in local demos. */
    async extendExpiry(id: string, expiresAt: Date): Promise<void> {
      await db.job.update({ where: { id }, data: { expiresAt } });
    },

    async listForAdmin(
      filters: AdminJobFilters,
      pagination: Pagination,
    ): Promise<{ total: number; jobs: AdminJobRecord[] }> {
      const where: Prisma.JobWhereInput = {
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.employerId ? { employerId: filters.employerId } : {}),
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: 'insensitive' } },
                { companyName: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [total, jobs] = await Promise.all([
        db.job.count({ where }),
        db.job.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: {
            employer: { select: { id: true, contactName: true, email: true, status: true } },
            _count: { select: { applications: true } },
          },
        }),
      ]);
      return { total, jobs };
    },

    async stats(now = new Date()): Promise<{
      total: number;
      live: number;
      expired: number;
      drafts: number;
    }> {
      const liveWhere: Prisma.JobWhereInput = {
        status: 'PUBLISHED',
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      };
      const [total, live, expired, drafts] = await Promise.all([
        db.job.count(),
        db.job.count({ where: liveWhere }),
        db.job.count({
          where: {
            OR: [{ status: 'EXPIRED' }, { status: 'PUBLISHED', expiresAt: { lte: now } }],
          },
        }),
        db.job.count({ where: { status: 'DRAFT' } }),
      ]);
      return { total, live, expired, drafts };
    },

    dayMs: DAY_MS,
  };
}

export type JobsRepository = ReturnType<typeof createJobsRepository>;
