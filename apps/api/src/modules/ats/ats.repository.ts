import type { ApplicationStage, AtsCandidate, DatabaseClient, Prisma } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type AtsCandidateUpdateInput = Prisma.AtsCandidateUpdateInput;
export type AtsTransaction = Prisma.TransactionClient;

export const atsCandidateInclude = {
  resume: true,
  job: true,
  employer: { select: { id: true, companyName: true, contactName: true } },
} satisfies Prisma.AtsCandidateInclude;

export type AtsCandidateRecord = Prisma.AtsCandidateGetPayload<{
  include: typeof atsCandidateInclude;
}>;

export interface AtsListFilters {
  employerId?: string;
  seekerId?: string;
  stage?: ApplicationStage;
  jobId?: string;
  resumeId?: string;
  q?: string;
}

export interface AtsUpsertFromApplicationInput {
  employerId: string;
  resumeId: string;
  jobId: string;
  applicationId: string;
  stage: ApplicationStage;
  score: number | null;
  tag: string | null;
  note: string | null;
}

export function createAtsRepository(db: DatabaseClient) {
  function whereFor(filters: AtsListFilters): Prisma.AtsCandidateWhereInput {
    return {
      ...(filters.employerId ? { employerId: filters.employerId } : {}),
      ...(filters.seekerId ? { resume: { ownerId: filters.seekerId } } : {}),
      ...(filters.stage ? { stage: filters.stage } : {}),
      ...(filters.jobId ? { jobId: filters.jobId } : {}),
      ...(filters.resumeId ? { resumeId: filters.resumeId } : {}),
      ...(filters.q
        ? {
            OR: [
              { resume: { headline: { contains: filters.q, mode: 'insensitive' } } },
              { resume: { applicantName: { contains: filters.q, mode: 'insensitive' } } },
              { tag: { contains: filters.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },

    async findById(id: string, tx?: Prisma.TransactionClient): Promise<AtsCandidateRecord | null> {
      return (tx ?? db).atsCandidate.findUnique({ where: { id }, include: atsCandidateInclude });
    },

    async findByScopeKey(scopeKey: string): Promise<Pick<AtsCandidate, 'id'> | null> {
      return db.atsCandidate.findUnique({ where: { scopeKey }, select: { id: true } });
    },

    async list(
      filters: AtsListFilters,
      pagination: Pagination,
    ): Promise<{
      total: number;
      candidates: AtsCandidateRecord[];
      stageCounts: Array<{ stage: ApplicationStage; count: number }>;
    }> {
      const where = whereFor(filters);
      const [total, candidates, grouped] = await Promise.all([
        db.atsCandidate.count({ where }),
        db.atsCandidate.findMany({
          where,
          orderBy: { updatedAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: atsCandidateInclude,
        }),
        db.atsCandidate.groupBy({
          by: ['stage'],
          where,
          _count: { _all: true },
        }),
      ]);
      return {
        total,
        candidates,
        stageCounts: grouped.map((group) => ({
          stage: group.stage,
          count: group._count._all,
        })),
      };
    },

    async create(
      data: Prisma.AtsCandidateUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<AtsCandidateRecord> {
      return (tx ?? db).atsCandidate.create({ data, include: atsCandidateInclude });
    },

    async update(
      id: string,
      data: Prisma.AtsCandidateUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<AtsCandidateRecord> {
      return (tx ?? db).atsCandidate.update({
        where: { id },
        data,
        include: atsCandidateInclude,
      });
    },

    async remove(id: string, tx?: Prisma.TransactionClient): Promise<void> {
      await (tx ?? db).atsCandidate.delete({ where: { id } });
    },

    async findApplicationByJobAndSeeker(
      jobId: string,
      seekerId: string,
      tx?: Prisma.TransactionClient,
    ): Promise<Pick<{ id: string }, 'id'> | null> {
      return (tx ?? db).application.findFirst({
        where: { jobId, seekerId },
        select: { id: true },
      });
    },

    async upsertFromApplication(
      input: AtsUpsertFromApplicationInput,
      tx?: Prisma.TransactionClient,
    ): Promise<AtsCandidate> {
      const scopeKey = `${input.employerId}:${input.resumeId}:${input.jobId}`;
      return (tx ?? db).atsCandidate.upsert({
        where: { scopeKey },
        update: { applicationId: input.applicationId },
        create: {
          employerId: input.employerId,
          resumeId: input.resumeId,
          jobId: input.jobId,
          applicationId: input.applicationId,
          stage: input.stage,
          score: input.score,
          tag: input.tag,
          note: input.note,
          scopeKey,
        },
      });
    },

    async syncApplicationStage(
      applicationId: string,
      stage: ApplicationStage,
      tx?: Prisma.TransactionClient,
    ): Promise<void> {
      await (tx ?? db).atsCandidate.updateMany({
        where: { applicationId },
        data: { stage, updatedAt: new Date() },
      });
    },
  };
}

export type AtsRepository = ReturnType<typeof createAtsRepository>;
