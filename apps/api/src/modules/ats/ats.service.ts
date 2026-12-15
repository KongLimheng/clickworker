import {
  PIPELINE_STAGES,
  type ApplicationStage,
  type AtsCandidateDto,
  type PipelineStage,
} from '@repo/contracts';
import type { z } from 'zod';
import type { CreateAtsCandidateRequestSchema, UpdateAtsCandidateRequestSchema } from '@repo/contracts';

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import { serializeAtsCandidate } from './ats.serializer.js';
import type { Actor } from '../../shared/types.js';
import type { AuditService } from '../audit/audit.service.js';
import type { JobsService } from '../jobs/jobs.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { AtsCandidateUpdateInput, AtsTransaction } from './ats.repository.js';
import type { UsersService } from '../users/users.service.js';
import type {
  AtsCandidateRecord,
  AtsListFilters,
  AtsRepository,
  AtsUpsertFromApplicationInput,
} from './ats.repository.js';

export interface AtsApplicationSync {
  syncStageFromAts(applicationId: string, stage: ApplicationStage, tx?: AtsTransaction): Promise<void>;
}

export interface AtsServiceDeps {
  repo: AtsRepository;
  jobs: JobsService;
  resumes: ResumesService;
  purchases: PurchasesService;
  users: UsersService;
  audit: AuditService;
  applications: AtsApplicationSync;
}

type CreateCandidateInput = z.infer<typeof CreateAtsCandidateRequestSchema>;
type UpdateCandidateInput = z.infer<typeof UpdateAtsCandidateRequestSchema>;

function scopeKey(employerId: string, resumeId: string, jobId: string | null): string {
  return `${employerId}:${resumeId}:${jobId ?? 'none'}`;
}

export function createAtsService({
  repo,
  jobs,
  resumes,
  purchases,
  users,
  audit,
  applications,
}: AtsServiceDeps) {
  function serialize(candidate: AtsCandidateRecord): AtsCandidateDto {
    return serializeAtsCandidate(candidate);
  }

  async function requireCandidate(id: string): Promise<AtsCandidateRecord> {
    const candidate = await repo.findById(id);
    if (!candidate) throw new NotFoundError('Candidate not found');
    return candidate;
  }

  async function requireOwned(actor: Actor, id: string): Promise<AtsCandidateRecord> {
    const candidate = await requireCandidate(id);
    if (candidate.employerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenError('You can only manage candidates in your own pipeline', 'ATS_OWNER_REQUIRED');
    }
    return candidate;
  }

  async function validateJob(jobId: string | null | undefined, employerId: string) {
    if (!jobId) return null;
    const job = await jobs.getRecord(jobId);
    if (job.employerId !== employerId) {
      throw new ForbiddenError('You can only link candidates to your own jobs', 'JOB_OWNER_REQUIRED');
    }
    return job;
  }

  return {
    serialize,

    async list(
      actor: Actor,
      filters: AtsListFilters,
      page: { page: number; limit: number },
    ): Promise<{
      data: AtsCandidateDto[];
      meta: ReturnType<typeof paginationMeta> & {
        stageCounts: Record<ApplicationStage, number>;
        pipeline: PipelineStage[];
      };
    }> {
      const scoped: AtsListFilters = {
        ...filters,
        ...(actor.role === 'EMPLOYER' ? { employerId: actor.id } : {}),
        ...(actor.role === 'SEEKER' ? { seekerId: actor.id } : {}),
        ...(actor.role === 'ADMIN' && filters.employerId
          ? { employerId: filters.employerId }
          : actor.role === 'ADMIN'
            ? { employerId: undefined }
            : {}),
      };
      const { total, candidates, stageCounts } = await repo.list(scoped, toPagination(page));
      const counts: Record<ApplicationStage, number> = {
        APPLIED: 0,
        SKILL_SCREENED: 0,
        INTERVIEW: 0,
        OFFER: 0,
        HIRED: 0,
        REJECTED: 0,
        WITHDRAWN: 0,
      };
      for (const entry of stageCounts) counts[entry.stage] = entry.count;
      return {
        data: candidates.map(serialize),
        meta: {
          ...paginationMeta(total, page.page, page.limit),
          stageCounts: counts,
          pipeline: [...PIPELINE_STAGES],
        },
      };
    },

    async create(actor: Actor, input: CreateCandidateInput, context: AuditContext): Promise<AtsCandidateDto> {
      const employer = await users.getById(actor.id);
      const resume = await resumes.getRecord(input.resumeId);

      if (actor.role === 'EMPLOYER') {
        if (!resume.published || resume.approval !== 'APPROVED' || resume.status === 'INACTIVE') {
          throw new NotFoundError('Resume not found');
        }
        if (!(await purchases.hasActiveUnlock(actor.id, resume.id))) {
          throw new ForbiddenError(
            'Unlock this resume before adding the candidate to your pipeline',
            'RESUME_LOCKED',
          );
        }
      }

      const job = await validateJob(input.jobId, actor.id);
      const key = scopeKey(actor.id, resume.id, job?.id ?? null);
      const existing = await repo.findByScopeKey(key);
      if (existing) {
        throw new ConflictError('This candidate is already in that pipeline', 'CANDIDATE_EXISTS');
      }

      const application = job ? await repo.findApplicationByJobAndSeeker(job.id, resume.ownerId) : null;

      const candidate = await repo.create({
        employerId: actor.id,
        resumeId: resume.id,
        jobId: job?.id ?? null,
        applicationId: application?.id ?? null,
        stage: input.stage,
        score: input.score ?? null,
        tag: input.tag ?? 'Talent Board',
        note: input.note ?? null,
        scopeKey: key,
      });

      await audit.record({
        action: 'ATS_CANDIDATE_ADDED',
        entityType: 'AtsCandidate',
        entityId: candidate.id,
        metadata: { resumeId: resume.id, jobId: job?.id ?? null, company: employer.companyName },
        context,
      });
      return serialize(candidate);
    },

    async update(
      actor: Actor,
      id: string,
      input: UpdateCandidateInput,
      context: AuditContext,
    ): Promise<AtsCandidateDto> {
      const candidate = await requireOwned(actor, id);
      const job =
        input.jobId !== undefined ? await validateJob(input.jobId, candidate.employerId) : candidate.job;
      const nextJobId = input.jobId !== undefined ? (job?.id ?? null) : candidate.jobId;
      const nextScopeKey =
        input.jobId !== undefined
          ? scopeKey(candidate.employerId, candidate.resumeId, nextJobId)
          : candidate.scopeKey;

      if (input.jobId !== undefined) {
        const conflict = await repo.findByScopeKey(nextScopeKey);
        if (conflict && conflict.id !== candidate.id) {
          throw new ConflictError('This candidate is already in that pipeline', 'CANDIDATE_EXISTS');
        }
      }

      const data: AtsCandidateUpdateInput = {
        ...(input.stage !== undefined ? { stage: input.stage } : {}),
        ...(input.score !== undefined ? { score: input.score } : {}),
        ...(input.tag !== undefined ? { tag: input.tag } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.jobId !== undefined
          ? { job: job ? { connect: { id: job.id } } : { disconnect: true } }
          : {}),
        ...(input.jobId !== undefined ? { scopeKey: nextScopeKey } : {}),
      };

      const updated = await repo.transaction(async (tx) => {
        const result = await repo.update(id, data, tx);
        if (input.stage !== undefined && result.applicationId) {
          await applications.syncStageFromAts(result.applicationId, input.stage, tx);
        }
        if (input.stage === 'HIRED') {
          await resumes.markHired(candidate.resumeId, tx);
        }
        return result;
      });

      await audit.record({
        action: 'ATS_CANDIDATE_UPDATED',
        entityType: 'AtsCandidate',
        entityId: id,
        metadata: {
          fromStage: candidate.stage,
          toStage: input.stage ?? candidate.stage,
          fields: Object.keys(input),
        },
        context,
      });
      return serialize(updated);
    },

    async remove(actor: Actor, id: string, context: AuditContext): Promise<void> {
      const candidate = await requireOwned(actor, id);
      if (candidate.stage === 'HIRED' && actor.role !== 'ADMIN') {
        throw new ValidationError('Hired candidates stay in the pipeline as a record', 'CANDIDATE_HIRED');
      }
      await repo.remove(id);
      await audit.record({
        action: 'ATS_CANDIDATE_REMOVED',
        entityType: 'AtsCandidate',
        entityId: id,
        context,
      });
    },

    async upsertFromApplication(input: AtsUpsertFromApplicationInput, tx?: AtsTransaction): Promise<void> {
      await repo.upsertFromApplication(input, tx);
    },

    async syncApplicationStage(
      applicationId: string,
      stage: ApplicationStage,
      tx?: AtsTransaction,
    ): Promise<void> {
      await repo.syncApplicationStage(applicationId, stage, tx);
    },
  };
}

export type AtsService = ReturnType<typeof createAtsService>;
