import type { DatabaseClient, Prisma, Resume as PrismaResume, ResumeFile, ResumeStatus } from '@repo/db';

export type ResumeEntity = PrismaResume;
export type ResumeUpdateInput = Prisma.ResumeUpdateInput;

import type { Pagination } from '../../shared/pagination.js';

export const resumeInclude = {
  owner: { select: { id: true, name: true, photoUrl: true, email: true, phone: true } },
  experiences: { orderBy: { sortOrder: 'asc' as const } },
  education: { orderBy: { sortOrder: 'asc' as const } },
  certifications: { orderBy: { sortOrder: 'asc' as const } },
  references: { orderBy: { sortOrder: 'asc' as const } },
  files: { include: { file: true }, orderBy: { sortOrder: 'asc' as const } },
} satisfies Prisma.ResumeInclude;

export type ResumeRecord = Prisma.ResumeGetPayload<{ include: typeof resumeInclude }>;

export type ResumeWithReviewer = Prisma.ResumeGetPayload<{
  include: typeof resumeInclude & {
    owner: {
      select: {
        id: true;
        name: true;
        email: true;
        phone: true;
        photoUrl: true;
        status: true;
      };
    };
  };
}>;

export interface ResumeListFilters {
  category?: string;
  workType?: 'FULL_TIME' | 'PART_TIME' | 'FREELANCE' | 'REMOTE' | 'CONTRACT';
  location?: string;
  minSalary?: number;
  maxSalary?: number;
  minExperience?: number;
  q?: string;
  sort: 'newest' | 'salary' | 'experience';
}

export interface MyResumeFilters {
  status?: 'AVAILABLE' | 'OPEN_TO_WORK' | 'HIRED' | 'INACTIVE';
  approval?: 'PENDING' | 'APPROVED' | 'REJECTED';
  ownerId?: string;
}

export interface AdminResumeFilters {
  approval?: 'PENDING' | 'APPROVED' | 'REJECTED';
  published?: boolean;
  q?: string;
}

export interface ResumeNestedInput {
  experiences?: Array<{
    title: string;
    company: string;
    period?: string | null;
    location?: string | null;
    duties: string[];
    wins: string[];
  }>;
  education?: Array<{ degree: string; institution: string; year?: string | null }>;
  certifications?: Array<{ program: string; issuer: string; year?: string | null }>;
  references?: Array<{
    name: string;
    position?: string | null;
    phone?: string | null;
    email?: string | null;
  }>;
}

function publicWhere(): Prisma.ResumeWhereInput {
  return { published: true, approval: 'APPROVED', status: { not: 'INACTIVE' } };
}

export function createResumesRepository(db: DatabaseClient) {
  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },

    async findById(id: string, tx?: Prisma.TransactionClient, includeRelations = true) {
      return (tx ?? db).resume.findUnique({
        where: { id },
        ...(includeRelations ? { include: resumeInclude } : {}),
      });
    },

    async getRecord(id: string, tx?: Prisma.TransactionClient): Promise<ResumeRecord | null> {
      return (tx ?? db).resume.findUnique({ where: { id }, include: resumeInclude });
    },

    async findPlainById(id: string): Promise<Prisma.ResumeGetPayload<object> | null> {
      return db.resume.findUnique({ where: { id } });
    },

    async listPublic(
      filters: ResumeListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; resumes: ResumeRecord[] }> {
      const where: Prisma.ResumeWhereInput = {
        ...publicWhere(),
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.workType ? { workType: filters.workType } : {}),
        ...(filters.location ? { location: { contains: filters.location, mode: 'insensitive' } } : {}),
        ...(filters.minSalary != null ? { salaryMax: { gte: filters.minSalary } } : {}),
        ...(filters.maxSalary != null ? { salaryMin: { lte: filters.maxSalary } } : {}),
        ...(filters.minExperience != null ? { yearsExperience: { gte: filters.minExperience } } : {}),
        ...(filters.q
          ? {
              OR: [
                { headline: { contains: filters.q, mode: 'insensitive' } },
                { applicantName: { contains: filters.q, mode: 'insensitive' } },
                { summary: { contains: filters.q, mode: 'insensitive' } },
                { skills: { has: filters.q } },
              ],
            }
          : {}),
      };
      const orderBy: Prisma.ResumeOrderByWithRelationInput[] =
        filters.sort === 'salary'
          ? [{ salaryMax: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
          : filters.sort === 'experience'
            ? [{ yearsExperience: 'desc' }, { createdAt: 'desc' }]
            : [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];

      const [total, resumes] = await Promise.all([
        db.resume.count({ where }),
        db.resume.findMany({
          where,
          orderBy,
          skip: pagination.skip,
          take: pagination.take,
          include: resumeInclude,
        }),
      ]);
      return { total, resumes };
    },

    async listMine(
      filters: MyResumeFilters,
      pagination: Pagination,
    ): Promise<{ total: number; resumes: ResumeRecord[] }> {
      const where: Prisma.ResumeWhereInput = {
        ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.approval ? { approval: filters.approval } : {}),
      };
      const [total, resumes] = await Promise.all([
        db.resume.count({ where }),
        db.resume.findMany({
          where,
          orderBy: { updatedAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: resumeInclude,
        }),
      ]);
      return { total, resumes };
    },

    async listByIds(ids: string[]): Promise<ResumeRecord[]> {
      if (ids.length === 0) return [];
      return db.resume.findMany({ where: { id: { in: ids } }, include: resumeInclude });
    },

    async listForAdmin(
      filters: AdminResumeFilters,
      pagination: Pagination,
    ): Promise<{ total: number; resumes: ResumeWithReviewer[] }> {
      const where: Prisma.ResumeWhereInput = {
        ...(filters.approval ? { approval: filters.approval } : {}),
        ...(filters.published !== undefined ? { published: filters.published } : {}),
        ...(filters.q
          ? {
              OR: [
                { headline: { contains: filters.q, mode: 'insensitive' } },
                { applicantName: { contains: filters.q, mode: 'insensitive' } },
                { owner: { email: { contains: filters.q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      };
      const [total, resumes] = await Promise.all([
        db.resume.count({ where }),
        db.resume.findMany({
          where,
          orderBy: [{ approval: 'asc' }, { updatedAt: 'desc' }],
          skip: pagination.skip,
          take: pagination.take,
          include: {
            ...resumeInclude,
            owner: {
              select: { id: true, name: true, email: true, phone: true, photoUrl: true, status: true },
            },
          },
        }),
      ]);
      return { total, resumes };
    },

    async create(data: Prisma.ResumeUncheckedCreateInput, tx?: Prisma.TransactionClient) {
      return (tx ?? db).resume.create({ data });
    },

    async update(id: string, data: Prisma.ResumeUpdateInput, tx?: Prisma.TransactionClient) {
      return (tx ?? db).resume.update({ where: { id }, data });
    },

    async delete(id: string): Promise<void> {
      await db.resume.delete({ where: { id } });
    },

    async replaceNested(
      tx: Prisma.TransactionClient,
      resumeId: string,
      input: ResumeNestedInput,
    ): Promise<void> {
      if (input.experiences) {
        await tx.resumeExperience.deleteMany({ where: { resumeId } });
        await tx.resumeExperience.createMany({
          data: input.experiences.map((entry, index) => ({
            resumeId,
            title: entry.title,
            company: entry.company,
            period: entry.period ?? null,
            location: entry.location ?? null,
            duties: entry.duties,
            wins: entry.wins,
            sortOrder: index,
          })),
        });
      }
      if (input.education) {
        await tx.resumeEducation.deleteMany({ where: { resumeId } });
        await tx.resumeEducation.createMany({
          data: input.education.map((entry, index) => ({
            resumeId,
            degree: entry.degree,
            institution: entry.institution,
            year: entry.year ?? null,
            sortOrder: index,
          })),
        });
      }
      if (input.certifications) {
        await tx.resumeCertification.deleteMany({ where: { resumeId } });
        await tx.resumeCertification.createMany({
          data: input.certifications.map((entry, index) => ({
            resumeId,
            program: entry.program,
            issuer: entry.issuer,
            year: entry.year ?? null,
            sortOrder: index,
          })),
        });
      }
      if (input.references) {
        await tx.resumeReference.deleteMany({ where: { resumeId } });
        await tx.resumeReference.createMany({
          data: input.references.map((entry, index) => ({
            resumeId,
            name: entry.name,
            position: entry.position ?? null,
            phone: entry.phone ?? null,
            email: entry.email ?? null,
            sortOrder: index,
          })),
        });
      }
    },

    async countFiles(
      resumeId: string,
      kind?: 'CV' | 'CERTIFICATE' | 'PORTFOLIO' | 'IMAGE' | 'OTHER',
    ): Promise<number> {
      return db.resumeFile.count({
        where: { resumeId, ...(kind ? { kind } : {}) },
      });
    },

    async findFileLink(resumeId: string, fileId: string): Promise<ResumeFile | null> {
      return db.resumeFile.findUnique({ where: { resumeId_fileId: { resumeId, fileId } } });
    },

    async createFileLink(data: Prisma.ResumeFileUncheckedCreateInput): Promise<ResumeFile> {
      return db.resumeFile.create({ data });
    },

    async deleteFileLink(resumeId: string, fileId: string): Promise<void> {
      await db.resumeFile.deleteMany({ where: { resumeId, fileId } });
    },

    async listResumeIdsForFile(fileId: string): Promise<string[]> {
      const links = await db.resumeFile.findMany({
        where: { fileId },
        select: { resumeId: true },
      });
      return links.map((link) => link.resumeId);
    },

    async ownedResumeIds(resumeIds: string[], ownerId: string): Promise<string[]> {
      if (resumeIds.length === 0) return [];
      const resumes = await db.resume.findMany({
        where: { id: { in: resumeIds }, ownerId },
        select: { id: true },
      });
      return resumes.map((resume) => resume.id);
    },

    async setStatus(id: string, status: ResumeStatus, tx?: Prisma.TransactionClient): Promise<void> {
      await (tx ?? db).resume.updateMany({ where: { id }, data: { status } });
    },

    async countPublishedByOwner(ownerId: string): Promise<number> {
      return db.resume.count({ where: { ownerId, published: true } });
    },

    async countPublished(): Promise<number> {
      return db.resume.count({ where: { published: true } });
    },

    async countByApproval(approval: 'PENDING' | 'APPROVED' | 'REJECTED'): Promise<number> {
      return db.resume.count({ where: { approval } });
    },

    async publishScheduled(now = new Date()): Promise<number> {
      const result = await db.resume.updateMany({
        where: {
          published: false,
          approval: 'APPROVED',
          status: { not: 'INACTIVE' },
          scheduledAt: { lte: now },
        },
        data: { published: true, publishedAt: now, scheduledAt: null },
      });
      return result.count;
    },

    async unpublishAllByOwner(ownerId: string, tx?: Prisma.TransactionClient): Promise<number> {
      const result = await (tx ?? db).resume.updateMany({
        where: { ownerId, published: true },
        data: { published: false, approval: 'PENDING' },
      });
      return result.count;
    },
  };
}

export type ResumesRepository = ReturnType<typeof createResumesRepository>;
