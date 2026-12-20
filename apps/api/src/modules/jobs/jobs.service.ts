import { JOB_LIFE_DAYS, type AdminJobDto, type JobDto } from '@repo/contracts';
import type { Cache } from '@repo/redis';
import { cacheKey } from '@repo/redis';

import { ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { AuditService } from '../audit/audit.service.js';
import type { UsersService } from '../users/users.service.js';
import type { JobEntity as Job, JobListFilters, JobsRepository, MyJobsFilters } from './jobs.repository.js';
import { serializeJob } from './jobs.serializer.js';

const DAY_MS = 86_400_000;
const JOB_CACHE_TTL_SECONDS = 60;

export interface CreateJobInput {
  title: string;
  khmerTitle?: string | null;
  coverUrl?: string | null;
  category: string;
  type: Job['type'];
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryPeriod: Job['salaryPeriod'];
  salaryNegotiable: boolean;
  location: string;
  posts: number;
  schedule?: string | null;
  description: string;
  requirements: string[];
  benefits: string[];
  status: 'DRAFT' | 'PUBLISHED';
  expiresAt?: Date;
}

export interface UpdateJobInput {
  title?: string;
  khmerTitle?: string | null;
  coverUrl?: string | null;
  category?: string;
  type?: Job['type'];
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryPeriod?: Job['salaryPeriod'];
  salaryNegotiable?: boolean;
  location?: string;
  posts?: number;
  schedule?: string | null;
  description?: string;
  requirements?: string[];
  benefits?: string[];
  status?: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'CLOSED';
  expiresAt?: Date | null;
}

export interface JobsServiceDeps {
  repo: JobsRepository;
  users: UsersService;
  cache: Cache;
  audit: AuditService;
}

export function createJobsService({ repo, users, cache, audit }: JobsServiceDeps) {
  function assertCanManage(job: Job, actor: Actor): void {
    if (job.employerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenError('You can only manage your own job postings', 'JOB_OWNER_REQUIRED');
    }
  }

  async function viewerFlags(
    viewer: Actor | null,
    jobs: Job[],
  ): Promise<Map<string, { savedByMe: boolean; appliedByMe: boolean }>> {
    const map = new Map<string, { savedByMe: boolean; appliedByMe: boolean }>();
    if (!viewer || jobs.length === 0) return map;
    const ids = jobs.map((job) => job.id);
    const [saved, applied] = await Promise.all([
      repo.savedJobIds(viewer.id, ids),
      viewer.role === 'SEEKER' ? repo.appliedJobIds(viewer.id, ids) : Promise.resolve(new Set<string>()),
    ]);
    for (const job of jobs) {
      map.set(job.id, { savedByMe: saved.has(job.id), appliedByMe: applied.has(job.id) });
    }
    return map;
  }

  function jobCacheKey(id: string): string {
    return cacheKey('api', 'jobs', 'job', id);
  }

  async function mergeViewerFlags(base: JobDto, viewer: Actor | null): Promise<JobDto> {
    if (!viewer) return base;
    const [saved, applied] = await Promise.all([
      repo.savedJobIds(viewer.id, [base.id]),
      viewer.role === 'SEEKER'
        ? repo.appliedJobIds(viewer.id, [base.id])
        : Promise.resolve(new Set<string>()),
    ]);
    return { ...base, savedByMe: saved.has(base.id), appliedByMe: applied.has(base.id) };
  }

  return {
    async list(
      filters: JobListFilters,
      viewer: Actor | null,
      page: { page: number; limit: number },
    ): Promise<{ data: JobDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const pagination = toPagination(page);
      const { total, jobs } = await repo.listPublic(filters, pagination);
      const flags = await viewerFlags(viewer, jobs);
      return {
        data: jobs.map((job) => serializeJob(job, flags.get(job.id))),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async listSaved(
      viewer: Actor,
      page: { page: number; limit: number },
    ): Promise<{ data: JobDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const pagination = toPagination(page);
      const { total, jobs } = await repo.listSaved(viewer.id, pagination);
      const flags = await viewerFlags(viewer, jobs);
      return {
        data: jobs.map((job) => serializeJob(job, { ...flags.get(job.id), savedByMe: true })),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async listMine(
      employerId: string,
      filters: MyJobsFilters,
      page: { page: number; limit: number },
    ): Promise<{ data: JobDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, jobs } = await repo.listMine(employerId, filters, toPagination(page));
      return {
        data: jobs.map((job) => serializeJob(job)),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async get(id: string, viewer: Actor | null): Promise<JobDto> {
      const cached = await cache.get<JobDto>(jobCacheKey(id));
      if (cached) return mergeViewerFlags(cached, viewer);

      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');

      const isOwner = viewer?.id === job.employerId;
      const isAdmin = viewer?.role === 'ADMIN';
      const expired = job.expiresAt != null && job.expiresAt.getTime() <= Date.now();
      if (!isOwner && !isAdmin && (job.status !== 'PUBLISHED' || expired)) {
        throw new NotFoundError('This job is no longer available');
      }

      if (job.status === 'PUBLISHED' && !expired && !isOwner) {
        await repo.incrementViews(job.id);
        job.views += 1;
      }

      const base = serializeJob(job);
      await cache.set(jobCacheKey(id), base, JOB_CACHE_TTL_SECONDS);
      return mergeViewerFlags(base, viewer);
    },

    async getRecord(id: string): Promise<Job> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');
      return job;
    },

    async create(employerId: string, input: CreateJobInput): Promise<Job> {
      const employer = await users.getById(employerId);
      if (!employer.companyName) {
        throw new ValidationError(
          'Add your company name to your profile before posting a job',
          'COMPANY_PROFILE_REQUIRED',
        );
      }

      const now = new Date();
      const published = input.status === 'PUBLISHED';
      return repo.create({
        employerId: employer.id,
        title: input.title,
        khmerTitle: input.khmerTitle ?? null,
        companyName: employer.companyName,
        companyLogoUrl: employer.companyLogoUrl,
        coverUrl: input.coverUrl ?? null,
        category: input.category,
        type: input.type,
        status: input.status,
        salaryMin: input.salaryMin ?? null,
        salaryMax: input.salaryMax ?? null,
        salaryPeriod: input.salaryPeriod,
        salaryNegotiable: input.salaryNegotiable,
        location: input.location,
        posts: input.posts,
        schedule: input.schedule ?? null,
        description: input.description,
        requirements: input.requirements,
        benefits: input.benefits,
        publishedAt: published ? now : null,
        expiresAt: published ? (input.expiresAt ?? new Date(now.getTime() + JOB_LIFE_DAYS * DAY_MS)) : null,
      });
    },

    async update(actor: Actor, id: string, input: UpdateJobInput): Promise<Job> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');
      assertCanManage(job, actor);

      const nextMin = input.salaryMin !== undefined ? input.salaryMin : job.salaryMin;
      const nextMax = input.salaryMax !== undefined ? input.salaryMax : job.salaryMax;
      if (nextMin != null && nextMax != null && nextMin > nextMax) {
        throw new ValidationError('Maximum salary must be at least the minimum', 'INVALID_SALARY_RANGE');
      }

      const data: Parameters<JobsRepository['update']>[1] = {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.khmerTitle !== undefined ? { khmerTitle: input.khmerTitle } : {}),
        ...(input.coverUrl !== undefined ? { coverUrl: input.coverUrl } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.salaryMin !== undefined ? { salaryMin: input.salaryMin } : {}),
        ...(input.salaryMax !== undefined ? { salaryMax: input.salaryMax } : {}),
        ...(input.salaryPeriod !== undefined ? { salaryPeriod: input.salaryPeriod } : {}),
        ...(input.salaryNegotiable !== undefined ? { salaryNegotiable: input.salaryNegotiable } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.posts !== undefined ? { posts: input.posts } : {}),
        ...(input.schedule !== undefined ? { schedule: input.schedule } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.requirements !== undefined ? { requirements: input.requirements } : {}),
        ...(input.benefits !== undefined ? { benefits: input.benefits } : {}),
      };

      if (input.status) {
        data.status = input.status;
        if (input.status === 'PUBLISHED') {
          const expiresAt = input.expiresAt ?? job.expiresAt;
          data.publishedAt = job.status === 'PUBLISHED' && job.publishedAt ? job.publishedAt : new Date();
          data.expiresAt =
            expiresAt && expiresAt.getTime() > Date.now()
              ? expiresAt
              : new Date(Date.now() + JOB_LIFE_DAYS * DAY_MS);
        }
      }
      if (input.expiresAt !== undefined) data.expiresAt = input.expiresAt;

      const updated = await repo.update(id, data);
      await cache.delete(jobCacheKey(id));
      return updated;
    },

    async close(actor: Actor, id: string): Promise<void> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');
      assertCanManage(job, actor);
      await repo.update(id, { status: 'CLOSED' });
      await cache.delete(jobCacheKey(id));
    },

    async publish(actor: Actor, id: string): Promise<Job> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');
      assertCanManage(job, actor);
      const updated = await repo.update(id, {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        expiresAt: new Date(Date.now() + JOB_LIFE_DAYS * DAY_MS),
      });
      await cache.delete(jobCacheKey(id));
      return updated;
    },

    async unpublish(actor: Actor, id: string): Promise<Job> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');
      assertCanManage(job, actor);
      const updated = await repo.update(id, { status: 'UNPUBLISHED' });
      await cache.delete(jobCacheKey(id));
      return updated;
    },

    async renew(actor: Actor, id: string): Promise<Job> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');
      assertCanManage(job, actor);
      const updated = await repo.update(id, {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        expiresAt: new Date(Date.now() + JOB_LIFE_DAYS * DAY_MS),
      });
      await cache.delete(jobCacheKey(id));
      return updated;
    },

    async save(userId: string, jobId: string): Promise<void> {
      const job = await repo.findById(jobId);
      if (!job || job.status === 'CLOSED') throw new NotFoundError('Job not found');
      await repo.save(userId, jobId);
    },

    async unsave(userId: string, jobId: string): Promise<void> {
      await repo.unsave(userId, jobId);
    },

    async countPublishedByEmployer(employerId: string): Promise<number> {
      return repo.countPublishedByEmployer(employerId);
    },

    async unpublishAllByEmployer(
      employerId: string,
      tx?: Parameters<JobsRepository['unpublishAllByEmployer']>[1],
    ): Promise<number> {
      return repo.unpublishAllByEmployer(employerId, tx);
    },

    async stats() {
      return repo.stats();
    },

    async listForAdmin(
      filters: Parameters<JobsRepository['listForAdmin']>[0],
      page: { page: number; limit: number },
    ): Promise<{ data: AdminJobDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, jobs } = await repo.listForAdmin(filters, toPagination(page));
      return {
        data: jobs.map((job) => ({
          ...serializeJob(job),
          employer: job.employer,
          applicationCount: job._count.applications,
        })),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async adminUpdate(id: string, input: { status?: Job['status']; expiresAt?: Date | null }): Promise<Job> {
      const job = await repo.findById(id);
      if (!job) throw new NotFoundError('Job not found');

      const data: Parameters<JobsRepository['update']>[1] = {};
      if (input.status) {
        data.status = input.status;
        if (input.status === 'PUBLISHED') {
          data.publishedAt = job.publishedAt ?? new Date();
          data.expiresAt =
            input.expiresAt ??
            (job.expiresAt && job.expiresAt > new Date()
              ? job.expiresAt
              : new Date(Date.now() + JOB_LIFE_DAYS * DAY_MS));
        }
      }
      if (input.expiresAt !== undefined) data.expiresAt = input.expiresAt;

      const updated = await repo.update(id, data);
      await cache.delete(jobCacheKey(id));
      return updated;
    },

    async expirePublished(now = new Date()): Promise<number> {
      return repo.expirePublished(now);
    },

    serialize: serializeJob,

    async recordAudit(
      action: string,
      entityId: string,
      context: AuditContext,
      metadata?: Parameters<AuditService['record']>[0]['metadata'],
    ): Promise<void> {
      await audit.record({
        action,
        entityType: 'Job',
        entityId,
        ...(metadata === undefined ? {} : { metadata }),
        context,
      });
    },

    /** Narrow helper used by other modules that only need open/closed state. */
    isOpen(job: Pick<Job, 'status' | 'expiresAt'>, now = new Date()): boolean {
      if (job.status !== 'PUBLISHED') return false;
      return job.expiresAt == null || job.expiresAt.getTime() > now.getTime();
    },
  };
}

export type JobsService = ReturnType<typeof createJobsService>;
export type { Actor };
