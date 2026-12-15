import type { ApplicationStage } from '@repo/contracts';
import type { Application, DatabaseClient, Job, Prisma, Resume, User } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export const applicationInclude = {
  job: true,
  resume: { select: { id: true, headline: true, applicantName: true, photoUrl: true, ownerId: true } },
  seeker: { select: { id: true, name: true, email: true, phone: true, photoUrl: true } },
} satisfies Prisma.ApplicationInclude;

export type ApplicationRecord = Application & {
  job: Job;
  resume: Pick<Resume, 'id' | 'headline' | 'applicantName' | 'photoUrl' | 'ownerId'> | null;
  seeker: Pick<User, 'id' | 'name' | 'email' | 'phone' | 'photoUrl'>;
};

export type ApplicationTransaction = Prisma.TransactionClient;

export function createApplicationsRepository(db: DatabaseClient) {
  return {
    async transaction<T>(fn: (tx: ApplicationTransaction) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },

    async findById(id: string, tx?: ApplicationTransaction): Promise<ApplicationRecord | null> {
      return (tx ?? db).application.findUnique({ where: { id }, include: applicationInclude });
    },

    async findIdByJobAndSeeker(jobId: string, seekerId: string): Promise<string | null> {
      const application = await db.application.findUnique({
        where: { jobId_seekerId: { jobId, seekerId } },
        select: { id: true },
      });
      return application?.id ?? null;
    },

    async create(
      data: Prisma.ApplicationUncheckedCreateInput,
      tx?: ApplicationTransaction,
    ): Promise<Application> {
      return (tx ?? db).application.create({ data });
    },

    async update(
      id: string,
      data: Prisma.ApplicationUpdateInput,
      tx?: ApplicationTransaction,
    ): Promise<Application> {
      return (tx ?? db).application.update({ where: { id }, data });
    },

    async listMine(
      seekerId: string,
      stage: ApplicationStage | undefined,
      pagination: Pagination,
    ): Promise<{ total: number; applications: ApplicationRecord[] }> {
      const where: Prisma.ApplicationWhereInput = {
        seekerId,
        ...(stage ? { stage } : {}),
      };
      const [total, applications] = await Promise.all([
        db.application.count({ where }),
        db.application.findMany({
          where,
          orderBy: { appliedAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: applicationInclude,
        }),
      ]);
      return { total, applications };
    },

    async listByJob(
      jobId: string,
      filters: { stage?: ApplicationStage; q?: string },
      pagination: Pagination,
    ): Promise<{ total: number; applications: ApplicationRecord[] }> {
      const where: Prisma.ApplicationWhereInput = {
        jobId,
        ...(filters.stage ? { stage: filters.stage } : {}),
        ...(filters.q
          ? {
              OR: [
                { seeker: { name: { contains: filters.q, mode: 'insensitive' } } },
                { seeker: { email: { contains: filters.q, mode: 'insensitive' } } },
                { resume: { headline: { contains: filters.q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      };
      const [total, applications] = await Promise.all([
        db.application.count({ where }),
        db.application.findMany({
          where,
          orderBy: { appliedAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: applicationInclude,
        }),
      ]);
      return { total, applications };
    },

    async countAll(): Promise<number> {
      return db.application.count();
    },

    async countHired(): Promise<number> {
      return db.application.count({ where: { stage: 'HIRED' } });
    },
  };
}

export type ApplicationsRepository = ReturnType<typeof createApplicationsRepository>;
