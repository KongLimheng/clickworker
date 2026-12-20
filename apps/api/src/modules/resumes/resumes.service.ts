import {
  RESUME_MIN_COMPLETE,
  calculateResumePrice,
  resumeCompleteness,
  type CompletenessResult,
  type ResumeDto,
  type ResumeQuote,
} from '@repo/contracts';
import type { AppConfig } from '@repo/config';
import type { UserRole as Role } from '@repo/contracts';
import type { z } from 'zod';
import type { CreateResumeRequestSchema, UpdateResumeRequestSchema } from '@repo/contracts';

import { ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination } from '../../shared/pagination.js';
import type { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../../shared/types.js';
import type {
  ResumeEntity as Resume,
  ResumeListFilters,
  ResumesRepository,
  ResumeRecord,
  ResumeUpdateInput,
} from './resumes.repository.js';

export type { ResumeEntity } from './resumes.repository.js';
import type { UsersService } from '../users/users.service.js';
import { serializeResume } from './resumes.serializer.js';

export interface UnlockLookup {
  set(employerId: string, resumeIds: string[]): Promise<Set<string>>;
  has(employerId: string, resumeId: string): Promise<boolean>;
  hasPending(employerId: string, resumeId: string): Promise<boolean>;
  freeLeft(employerId: string): Promise<number>;
}

export interface ResumePriceSink {
  upsert(resume: {
    id: string;
    ownerId: string;
    headline: string;
    category: string;
    yearsExperience: number;
    skills: string[];
    languages: string[];
  }): Promise<void>;
  cents(resumeId: string): Promise<number | null>;
}

export interface ResumesServiceDeps {
  repo: ResumesRepository;
  users: UsersService;
  unlocks: UnlockLookup;
  prices: ResumePriceSink;
  audit: AuditService;
  config: AppConfig;
}

type CreateResumeInput = z.infer<typeof CreateResumeRequestSchema>;
type UpdateResumeInput = z.infer<typeof UpdateResumeRequestSchema>;

function completenessFor(
  input: {
    photoUrl?: string | null;
    applicantName?: string | null;
    headline?: string | null;
    category?: string | null;
    workType?: string | null;
    location?: string | null;
    salaryMin?: number | null;
    yearsExperience?: number | null;
    skills?: readonly string[] | null;
    languages?: readonly string[] | null;
    summary?: string | null;
    highlights?: readonly string[] | null;
    experiences?: readonly unknown[] | null;
    education?: readonly unknown[] | null;
    certifications?: readonly unknown[] | null;
    tools?: string | null;
    phone?: string | null;
    email?: string | null;
    telegram?: string | null;
    linkedin?: string | null;
    availability?: string | null;
  },
  attachmentKinds: string[] = [],
): CompletenessResult {
  return resumeCompleteness({
    photoUrl: input.photoUrl,
    name: input.applicantName,
    headline: input.headline,
    category: input.category,
    workType: input.workType,
    location: input.location,
    salaryMin: input.salaryMin ?? null,
    yearsExperience: input.yearsExperience ?? null,
    skills: input.skills,
    languages: input.languages,
    summary: input.summary,
    highlights: input.highlights,
    experience: input.experiences,
    education: input.education,
    certifications: input.certifications,
    tools: input.tools,
    phone: input.phone,
    email: input.email,
    telegram: input.telegram,
    linkedin: input.linkedin,
    availability: input.availability,
    attachmentKinds,
  });
}

export function createResumesService({ repo, users, unlocks, prices, audit, config }: ResumesServiceDeps) {
  const publicBaseUrl = config.API_PUBLIC_URL;

  function serialize(record: ResumeRecord, viewer: Parameters<typeof serializeResume>[2]) {
    return serializeResume(record, { publicBaseUrl }, viewer);
  }

  function assertOwner(actor: Actor, resume: Pick<Resume, 'ownerId'>): void {
    if (resume.ownerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenError('You can only edit your own resume', 'RESUME_OWNER_REQUIRED');
    }
  }

  async function viewerFor(
    actor: Actor | null,
    resumeId?: string,
  ): Promise<{ id: string | null; role: Role | null; unlocked?: boolean; freeUnlocksLeft?: number }> {
    if (!actor) return { id: null, role: null };
    if (actor.role !== 'EMPLOYER') return { id: actor.id, role: actor.role };
    const [unlocked, freeUnlocksLeft] = await Promise.all([
      resumeId ? unlocks.has(actor.id, resumeId) : Promise.resolve(false),
      unlocks.freeLeft(actor.id),
    ]);
    return { id: actor.id, role: 'EMPLOYER', unlocked, freeUnlocksLeft };
  }

  async function requireRecord(id: string): Promise<ResumeRecord> {
    const record = await repo.getRecord(id);
    if (!record) throw new NotFoundError('Resume not found');
    return record;
  }

  return {
    serialize,
    getRecord: requireRecord,

    async getRecordsByIds(ids: string[]): Promise<ResumeRecord[]> {
      return repo.listByIds(ids);
    },

    async getOwnership(id: string): Promise<{ id: string; ownerId: string; status: string }> {
      const resume = await repo.findPlainById(id);
      if (!resume) throw new NotFoundError('Resume not found');
      return { id: resume.id, ownerId: resume.ownerId, status: resume.status };
    },

    async countAttachments(
      resumeId: string,
      kind?: 'CV' | 'CERTIFICATE' | 'PORTFOLIO' | 'IMAGE' | 'OTHER',
    ): Promise<number> {
      return repo.countFiles(resumeId, kind);
    },

    async findAttachmentLink(resumeId: string, fileId: string) {
      return repo.findFileLink(resumeId, fileId);
    },

    async linkFile(
      resumeId: string,
      data: {
        fileId: string;
        kind: 'CV' | 'CERTIFICATE' | 'PORTFOLIO' | 'IMAGE' | 'OTHER';
        sortOrder?: number;
        generated?: boolean;
      },
    ) {
      return repo.createFileLink({
        resumeId,
        fileId: data.fileId,
        kind: data.kind,
        sortOrder: data.sortOrder ?? 0,
        generated: data.generated ?? false,
      });
    },

    async unlinkFile(resumeId: string, fileId: string): Promise<void> {
      await repo.deleteFileLink(resumeId, fileId);
    },

    async resumeIdsForFile(fileId: string): Promise<string[]> {
      return repo.listResumeIdsForFile(fileId);
    },

    async ownsAnyResume(resumeIds: string[], ownerId: string): Promise<boolean> {
      const owned = await repo.ownedResumeIds(resumeIds, ownerId);
      return owned.length > 0;
    },

    async markHired(id: string, tx?: Parameters<ResumesRepository['setStatus']>[2]): Promise<void> {
      await repo.setStatus(id, 'HIRED', tx);
    },

    async listPublic(
      filters: ResumeListFilters,
      actor: Actor | null,
      page: { page: number; limit: number },
    ): Promise<{ data: ResumeDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, resumes } = await repo.listPublic(filters, toPagination(page));
      let unlocked = new Set<string>();
      let freeLeft = 0;
      if (actor?.role === 'EMPLOYER') {
        [unlocked, freeLeft] = await Promise.all([
          unlocks.set(
            actor.id,
            resumes.map((resume) => resume.id),
          ),
          unlocks.freeLeft(actor.id),
        ]);
      }
      return {
        data: resumes.map((resume) =>
          serialize(resume, {
            id: actor?.id,
            role: actor?.role,
            unlocked: unlocked.has(resume.id),
            freeUnlocksLeft: freeLeft,
          }),
        ),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async listMine(
      actor: Actor,
      filters: {
        status?: 'AVAILABLE' | 'OPEN_TO_WORK' | 'HIRED' | 'INACTIVE';
        approval?: 'PENDING' | 'APPROVED' | 'REJECTED';
      },
      page: { page: number; limit: number },
    ): Promise<{ data: ResumeDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, resumes } = await repo.listMine(
        {
          ...filters,
          ...(actor.role === 'ADMIN' ? {} : { ownerId: actor.id }),
        },
        toPagination(page),
      );
      return {
        data: resumes.map((resume) => serialize(resume, { id: actor.id, role: actor.role })),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async get(id: string, actor: Actor): Promise<ResumeDto> {
      const resume = await requireRecord(id);
      const isOwnerOrAdmin = actor.id === resume.ownerId || actor.role === 'ADMIN';

      if (!isOwnerOrAdmin) {
        if (!resume.published || resume.approval !== 'APPROVED' || resume.status === 'INACTIVE') {
          throw new NotFoundError('Resume not found');
        }
        if (actor.role === 'SEEKER') {
          throw new ForbiddenError('Employers use the talent board to view profiles', 'EMPLOYER_ONLY');
        }
      }
      return serialize(resume, await viewerFor(actor, resume.id));
    },

    async quote(id: string, actor: Actor): Promise<ResumeQuote> {
      const resume = await requireRecord(id);
      const registeredCents = await prices.cents(resume.id);
      const price = calculateResumeQuote(resume, registeredCents);
      if (actor.role !== 'EMPLOYER') return price;
      if (!resume.published || resume.approval !== 'APPROVED') {
        throw new NotFoundError('Resume not found');
      }
      const [unlocked, pending, freeLeft] = await Promise.all([
        unlocks.has(actor.id, resume.id),
        unlocks.hasPending(actor.id, resume.id),
        unlocks.freeLeft(actor.id),
      ]);
      return {
        ...price,
        freeUnlocksLeft: freeLeft,
        hasPurchased: unlocked,
        pendingPayment: pending,
      };
    },

    async create(
      actor: Actor,
      input: CreateResumeInput,
      context: Parameters<AuditService['record']>[0]['context'],
    ): Promise<{ resume: ResumeDto; completeness: CompletenessResult }> {
      const owner = await users.getById(actor.id);
      const completeness = completenessFor({
        ...input,
        applicantName: input.applicantName ?? owner.name,
        phone: input.phone ?? owner.phone,
        email: input.email ?? owner.email,
      });
      if (input.submit && completeness.pct < RESUME_MIN_COMPLETE) {
        throw new ValidationError(
          `Complete at least ${RESUME_MIN_COMPLETE}% of the resume before submitting (currently ${completeness.pct}%)`,
          'RESUME_INCOMPLETE',
          { completeness },
        );
      }

      const created = await repo.transaction(async (tx) => {
        const resume = await repo.create(
          {
            ownerId: actor.id,
            applicantName: input.applicantName ?? owner.name ?? 'Job Seeker',
            photoUrl: input.photoUrl ?? owner.photoUrl ?? null,
            headline: input.headline,
            khmerHeadline: input.khmerHeadline ?? null,
            category: input.category,
            workType: input.workType,
            salaryMin: input.salaryMin ?? null,
            salaryMax: input.salaryMax ?? null,
            salaryPeriod: input.salaryPeriod,
            salaryNegotiable: input.salaryNegotiable,
            location: input.location,
            provinces: input.provinces,
            coverUrl: input.coverUrl ?? null,
            yearsExperience: input.yearsExperience,
            skills: input.skills,
            languages: input.languages,
            summary: input.summary,
            background: input.background ?? null,
            highlights: input.highlights,
            tools: input.tools ?? null,
            availability: input.availability ?? null,
            phone: input.phone ?? owner.phone ?? null,
            email: input.email ?? owner.email ?? null,
            telegram: input.telegram ?? null,
            linkedin: input.linkedin ?? null,
            status: 'AVAILABLE',
            published: false,
            approval: input.submit ? 'PENDING' : null,
            scheduledAt: input.submit ? new Date() : null,
          },
          tx,
        );
        await repo.replaceNested(tx, resume.id, input);
        return resume;
      });

      await prices.upsert(created);

      await audit.record({
        action: input.submit ? 'RESUME_SUBMITTED' : 'RESUME_CREATED',
        entityType: 'Resume',
        entityId: created.id,
        metadata: { completeness: completeness.pct, submitted: input.submit },
        context,
      });

      return {
        resume: serialize(await requireRecord(created.id), { id: actor.id, role: actor.role }),
        completeness,
      };
    },

    async update(
      actor: Actor,
      id: string,
      input: UpdateResumeInput,
      context: Parameters<AuditService['record']>[0]['context'],
    ): Promise<{ resume: ResumeDto; completeness?: CompletenessResult }> {
      const existing = await requireRecord(id);
      assertOwner(actor, existing);
      if (existing.status === 'HIRED' && actor.role !== 'ADMIN') {
        throw new ValidationError(
          'This resume is marked as hired and can no longer be edited',
          'RESUME_HIRED',
        );
      }

      const nextMin = input.salaryMin !== undefined ? input.salaryMin : existing.salaryMin;
      const nextMax = input.salaryMax !== undefined ? input.salaryMax : existing.salaryMax;
      if (nextMin != null && nextMax != null && nextMin > nextMax) {
        throw new ValidationError('Maximum salary must be at least the minimum', 'INVALID_SALARY_RANGE');
      }

      const data: ResumeUpdateInput = {};
      const directFields = [
        'applicantName',
        'photoUrl',
        'headline',
        'khmerHeadline',
        'category',
        'workType',
        'salaryMin',
        'salaryMax',
        'salaryPeriod',
        'salaryNegotiable',
        'location',
        'provinces',
        'coverUrl',
        'yearsExperience',
        'skills',
        'languages',
        'summary',
        'background',
        'highlights',
        'tools',
        'availability',
        'phone',
        'email',
        'telegram',
        'linkedin',
      ] as const;
      for (const field of directFields) {
        if (input[field] !== undefined) {
          Object.assign(data, { [field]: input[field] });
        }
      }

      let completeness: CompletenessResult | undefined;
      const isAdmin = actor.role === 'ADMIN';
      if (input.submit && !isAdmin) {
        completeness = completenessFor(
          { ...existing, ...input, applicantName: input.applicantName ?? existing.applicantName },
          existing.files.map((entry) => entry.kind),
        );
        if (completeness.pct < RESUME_MIN_COMPLETE) {
          throw new ValidationError(
            `Complete at least ${RESUME_MIN_COMPLETE}% of the resume before submitting (currently ${completeness.pct}%)`,
            'RESUME_INCOMPLETE',
            { completeness },
          );
        }
        data.approval = 'PENDING';
        data.published = false;
        data.reviewNote = null;
        data.scheduledAt = new Date();
      } else if (!isAdmin && existing.published) {
        data.published = false;
        data.approval = 'PENDING';
        data.reviewNote = null;
        data.scheduledAt = new Date();
      }

      const updated = await repo.transaction(async (tx) => {
        const resume = await repo.update(id, data, tx);
        await repo.replaceNested(tx, id, input);
        return resume;
      });

      await prices.upsert(updated);

      await audit.record({
        action: input.submit ? 'RESUME_RESUBMITTED' : 'RESUME_UPDATED',
        entityType: 'Resume',
        entityId: id,
        metadata: { fields: Object.keys(input) },
        context,
      });

      return {
        resume: serialize(await requireRecord(updated.id), { id: actor.id, role: actor.role }),
        ...(completeness ? { completeness } : {}),
      };
    },

    async remove(
      actor: Actor,
      id: string,
      context: Parameters<AuditService['record']>[0]['context'],
    ): Promise<void> {
      const resume = await requireRecord(id);
      assertOwner(actor, resume);
      await repo.delete(id);
      await audit.record({ action: 'RESUME_DELETED', entityType: 'Resume', entityId: id, context });
    },

    async submit(
      actor: Actor,
      id: string,
      context: Parameters<AuditService['record']>[0]['context'],
    ): Promise<{ resume: ResumeDto; completeness: CompletenessResult }> {
      const resume = await requireRecord(id);
      if (resume.ownerId !== actor.id) {
        throw new ForbiddenError('You can only submit your own resume', 'RESUME_OWNER_REQUIRED');
      }
      if (resume.status === 'HIRED') {
        throw new ValidationError('Hired resumes stay visible but cannot be re-submitted', 'RESUME_HIRED');
      }
      const completeness = completenessFor(
        resume,
        resume.files.map((entry) => entry.kind),
      );
      if (completeness.pct < RESUME_MIN_COMPLETE) {
        throw new ValidationError(
          `Complete at least ${RESUME_MIN_COMPLETE}% of the resume before submitting (currently ${completeness.pct}%)`,
          'RESUME_INCOMPLETE',
          { completeness },
        );
      }
      await repo.update(id, {
        approval: 'PENDING',
        reviewNote: null,
        published: false,
        scheduledAt: new Date(),
      });
      await audit.record({ action: 'RESUME_SUBMITTED', entityType: 'Resume', entityId: id, context });
      return {
        resume: serialize(await requireRecord(id), { id: actor.id, role: 'SEEKER' }),
        completeness,
      };
    },

    async countPublishedByOwner(ownerId: string): Promise<number> {
      return repo.countPublishedByOwner(ownerId);
    },

    async countStats() {
      const [published, pendingApproval, rejected] = await Promise.all([
        repo.countPublished(),
        repo.countByApproval('PENDING'),
        repo.countByApproval('REJECTED'),
      ]);
      return { published, pendingApproval, rejected };
    },

    async listForAdmin(
      filters: { approval?: 'PENDING' | 'APPROVED' | 'REJECTED'; published?: boolean; q?: string },
      page: { page: number; limit: number },
    ) {
      const { total, resumes } = await repo.listForAdmin(filters, toPagination(page));
      return {
        data: resumes.map((resume) =>
          serializeResume(resume, { publicBaseUrl }, { id: null, role: 'ADMIN' }),
        ),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async approve(
      adminId: string,
      id: string,
      note: string | null | undefined,
      context: Parameters<AuditService['record']>[0]['context'],
    ) {
      const resume = await repo.findPlainById(id);
      if (!resume) throw new NotFoundError('Resume not found');
      if (resume.status === 'INACTIVE') {
        throw new ValidationError('Reactivate this resume before approving it', 'RESUME_INACTIVE');
      }
      const updated = await repo.update(id, {
        approval: 'APPROVED',
        published: true,
        publishedAt: new Date(),
        reviewedAt: new Date(),
        reviewer: { connect: { id: adminId } },
        reviewNote: note ?? null,
        scheduledAt: null,
      });
      await prices.upsert(updated);
      await audit.record({
        action: 'RESUME_APPROVED',
        entityType: 'Resume',
        entityId: id,
        metadata: { ownerId: resume.ownerId },
        context,
      });
      return serialize(await requireRecord(id), { id: null, role: 'ADMIN' });
    },

    async reject(
      adminId: string,
      id: string,
      note: string,
      context: Parameters<AuditService['record']>[0]['context'],
    ) {
      const resume = await repo.findPlainById(id);
      if (!resume) throw new NotFoundError('Resume not found');
      await repo.update(id, {
        approval: 'REJECTED',
        published: false,
        reviewedAt: new Date(),
        reviewer: { connect: { id: adminId } },
        reviewNote: note,
        scheduledAt: null,
      });
      await audit.record({
        action: 'RESUME_REJECTED',
        entityType: 'Resume',
        entityId: id,
        metadata: { ownerId: resume.ownerId, note },
        context,
      });
      return serialize(await requireRecord(id), { id: null, role: 'ADMIN' });
    },

    async publishScheduled(now = new Date()): Promise<number> {
      return repo.publishScheduled(now);
    },

    async unpublishAllByOwner(
      ownerId: string,
      tx?: Parameters<ResumesRepository['unpublishAllByOwner']>[1],
    ): Promise<number> {
      return repo.unpublishAllByOwner(ownerId, tx);
    },
  };
}

function calculateResumeQuote(resume: ResumeRecord, registeredCents: number | null): ResumeQuote {
  const price = calculateResumePrice({
    headline: resume.headline,
    category: resume.category,
    yearsExperience: resume.yearsExperience,
    skills: resume.skills,
    languages: resume.languages,
  });
  const priceCents = registeredCents ?? Math.round(price.total * 100);
  return {
    total: priceCents / 100,
    priceCents,
    breakdown: price.parts,
    freeUnlocksLeft: 0,
    hasPurchased: false,
    pendingPayment: false,
  };
}

export type ResumesService = ReturnType<typeof createResumesService>;
