import type { ApplicationDto, ApplicationStage } from '@repo/contracts';
import type { z } from 'zod';
import type { ApplyRequestSchema, ApplicationStageRequestSchema } from '@repo/contracts';

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import { matchScore } from '../../shared/utils/matching.js';
import type { AuditService } from '../audit/audit.service.js';
import type { AtsService } from '../ats/ats.service.js';
import type { JobsService } from '../jobs/jobs.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import type { UsersService } from '../users/users.service.js';
import type {
  ApplicationRecord,
  ApplicationsRepository,
  ApplicationTransaction,
} from './applications.repository.js';
import { serializeApplication } from './applications.serializer.js';

export interface ApplicationsServiceDeps {
  repo: ApplicationsRepository;
  jobs: JobsService;
  resumes: ResumesService;
  ats: AtsService;
  audit: AuditService;
  users: UsersService;
  uploads: UploadsService;
}

type ApplyInput = z.infer<typeof ApplyRequestSchema>;
type StageInput = z.infer<typeof ApplicationStageRequestSchema>;

export function createApplicationsService({
  repo,
  jobs,
  resumes,
  ats,
  audit,
  users,
  uploads,
}: ApplicationsServiceDeps) {
  async function requireApplication(id: string): Promise<ApplicationRecord> {
    const application = await repo.findById(id);
    if (!application) throw new NotFoundError('Application not found');
    return application;
  }

  async function requireEmployerApplication(actor: Actor, id: string): Promise<ApplicationRecord> {
    const application = await requireApplication(id);
    if (application.job.employerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenError('You can only manage applications for your own jobs', 'JOB_OWNER_REQUIRED');
    }
    return application;
  }

  return {
    async apply(
      seekerId: string,
      jobId: string,
      input: ApplyInput,
      context: AuditContext,
    ): Promise<ApplicationDto> {
      const job = await jobs.getRecord(jobId);
      if (!jobs.isOpen(job)) {
        throw new ValidationError('This job is no longer accepting applications', 'JOB_NOT_OPEN');
      }

      let resumeId: string | null = null;
      let score: number | null = null;
      if (input.resumeId) {
        const resume = await resumes.getRecord(input.resumeId);
        if (resume.ownerId !== seekerId) {
          throw new ForbiddenError('You can only apply with your own resume');
        }
        if (resume.status === 'HIRED') {
          throw new ValidationError('This resume is marked as hired and can no longer apply', 'RESUME_HIRED');
        }
        resumeId = resume.id;
        score = matchScore(resume, job);
      }

      const existing = await repo.findIdByJobAndSeeker(jobId, seekerId);
      if (existing) {
        throw new ConflictError('You already applied for this job', 'ALREADY_APPLIED');
      }

      if (input.cvFileId) {
        await uploads.assertApplicationCv(seekerId, input.cvFileId);
      }
      const seeker = await users.getById(seekerId);
      const skills = input.skills ?? seeker.skills;

      const responseResumeId = resumeId;
      const cvFileId = input.cvFileId ?? null;
      const application = await repo.transaction(async (tx) => {
        const created = await repo.create(
          {
            jobId,
            seekerId,
            resumeId: responseResumeId,
            cvFileId,
            skills,
            coverLetter: input.coverLetter ?? null,
            expectedSalary: input.expectedSalary ?? null,
            matchScore: score,
            stage: 'APPLIED',
          },
          tx,
        );

        if (responseResumeId) {
          await ats.upsertFromApplication(
            {
              employerId: job.employerId,
              resumeId: responseResumeId,
              jobId: job.id,
              applicationId: created.id,
              stage: 'APPLIED',
              score,
              tag: 'Application',
              note: input.coverLetter ?? null,
            },
            tx,
          );
        }
        return created;
      });

      await audit.record({
        action: 'APPLICATION_SUBMITTED',
        entityType: 'Application',
        entityId: application.id,
        metadata: { jobId, resumeId: responseResumeId, cvFileId, matchScore: score },
        context,
      });

      const loaded = await requireApplication(application.id);
      return serializeApplication(loaded);
    },

    async listMine(
      seekerId: string,
      filters: { stage?: ApplicationStage },
      page: { page: number; limit: number },
    ): Promise<{ data: ApplicationDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, applications } = await repo.listMine(seekerId, filters.stage, toPagination(page));
      return {
        data: applications.map((application) => serializeApplication(application)),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async get(actor: Actor, id: string): Promise<ApplicationDto> {
      const application = await requireApplication(id);
      const isSeekerOwner = application.seekerId === actor.id;
      const isEmployerOwner = application.job.employerId === actor.id;
      if (!isSeekerOwner && !isEmployerOwner && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You do not have access to this application', 'APPLICATION_FORBIDDEN');
      }
      return serializeApplication(application, isEmployerOwner || actor.role === 'ADMIN');
    },

    async listByJob(
      actor: Actor,
      jobId: string,
      filters: { stage?: ApplicationStage; q?: string },
      page: { page: number; limit: number },
    ): Promise<{
      data: ApplicationDto[];
      meta: ReturnType<typeof paginationMeta>;
      job: { id: string; title: string; companyName: string };
    }> {
      const job = await jobs.getRecord(jobId);
      if (job.employerId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You can only view applications for your own jobs', 'JOB_OWNER_REQUIRED');
      }
      const { total, applications } = await repo.listByJob(jobId, filters, toPagination(page));
      return {
        data: applications.map((application) => serializeApplication(application, true)),
        meta: paginationMeta(total, page.page, page.limit),
        job: { id: job.id, title: job.title, companyName: job.companyName },
      };
    },

    async updateStage(
      actor: Actor,
      id: string,
      input: StageInput,
      context: AuditContext,
    ): Promise<ApplicationDto> {
      const application = await requireEmployerApplication(actor, id);
      if (input.stage === 'REJECTED' && !input.rejectionReason && !application.rejectionReason) {
        throw new ValidationError(
          'Add a short rejection reason before rejecting an application',
          'REASON_REQUIRED',
        );
      }

      await repo.transaction(async (tx) => {
        await repo.update(
          id,
          {
            stage: input.stage,
            stageUpdatedAt: new Date(),
            ...(input.employerNote !== undefined ? { employerNote: input.employerNote } : {}),
            ...(input.rejectionReason !== undefined ? { rejectionReason: input.rejectionReason } : {}),
          },
          tx,
        );

        if (application.resumeId) {
          await ats.syncApplicationStage(id, input.stage, tx);
          if (input.stage === 'HIRED') {
            await resumes.markHired(application.resumeId, tx);
          }
        }
      });

      await audit.record({
        action: 'APPLICATION_STAGE_CHANGED',
        entityType: 'Application',
        entityId: id,
        metadata: { from: application.stage, to: input.stage },
        context,
      });

      return serializeApplication(await requireApplication(id), true);
    },

    async withdraw(actor: Actor, id: string, context: AuditContext): Promise<ApplicationDto> {
      const application = await requireApplication(id);
      if (application.seekerId !== actor.id) {
        throw new ForbiddenError('You can only withdraw your own application', 'APPLICATION_FORBIDDEN');
      }
      if (['HIRED', 'REJECTED', 'WITHDRAWN'].includes(application.stage)) {
        throw new ValidationError('This application can no longer be withdrawn', 'INVALID_STAGE_TRANSITION');
      }

      await repo.transaction(async (tx) => {
        await repo.update(id, { stage: 'WITHDRAWN', stageUpdatedAt: new Date() }, tx);
        await ats.syncApplicationStage(id, 'WITHDRAWN', tx);
      });
      await audit.record({
        action: 'APPLICATION_WITHDRAWN',
        entityType: 'Application',
        entityId: id,
        context,
      });
      return serializeApplication(await requireApplication(id));
    },

    async findIdByJobAndSeeker(jobId: string, seekerId: string): Promise<string | null> {
      return repo.findIdByJobAndSeeker(jobId, seekerId);
    },

    async syncStageFromAts(
      applicationId: string,
      stage: ApplicationStage,
      tx?: ApplicationTransaction,
    ): Promise<void> {
      const existing = await repo.findById(applicationId, tx);
      if (!existing) throw new NotFoundError('Application not found');
      await repo.update(applicationId, { stage, stageUpdatedAt: new Date() }, tx);
    },

    async counts() {
      const [total, hired] = await Promise.all([repo.countAll(), repo.countHired()]);
      return { total, hired };
    },
  };
}

export type ApplicationsService = ReturnType<typeof createApplicationsService>;
