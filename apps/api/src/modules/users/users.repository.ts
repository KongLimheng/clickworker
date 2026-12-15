import type { DatabaseClient, Prisma, User } from '@repo/db';

export type UserEntity = User;
export type UserUpdateInput = Prisma.UserUpdateInput;

import type { Pagination } from '../../shared/pagination.js';

export interface EmployerListFilters {
  q?: string;
  sector?: string;
}

export interface ContactDefaults {
  phone: string | null;
  email: string | null;
}

export function createUsersRepository(db: DatabaseClient) {
  return {
    async findById(id: string, tx?: Prisma.TransactionClient): Promise<User | null> {
      return (tx ?? db).user.findUnique({ where: { id } });
    },

    async findByIdOrFail(id: string, tx?: Prisma.TransactionClient): Promise<User> {
      return (tx ?? db).user.findUniqueOrThrow({ where: { id } });
    },

    async findForAuth(id: string): Promise<Pick<User, 'id' | 'role' | 'status'> | null> {
      return db.user.findUnique({
        where: { id },
        select: { id: true, role: true, status: true },
      });
    },

    async findByEmail(email: string): Promise<User | null> {
      return db.user.findUnique({ where: { email } });
    },

    async findByPhoneNormalized(phoneNormalized: string): Promise<User | null> {
      return db.user.findUnique({ where: { phoneNormalized } });
    },

    async findByEmailOrPhone(email: string | null, phoneNormalized: string | null): Promise<User | null> {
      if (!email && !phoneNormalized) return null;
      return db.user.findFirst({
        where: {
          OR: [...(email ? [{ email }] : []), ...(phoneNormalized ? [{ phoneNormalized }] : [])],
        },
      });
    },

    async findByCompanySlug(companySlug: string, excludeId?: string): Promise<Pick<User, 'id'> | null> {
      return db.user.findFirst({
        where: { companySlug, ...(excludeId ? { id: { not: excludeId } } : {}) },
        select: { id: true },
      });
    },

    async create(data: Prisma.UserUncheckedCreateInput): Promise<User> {
      return db.user.create({ data });
    },

    async update(id: string, data: Prisma.UserUpdateInput, tx?: Prisma.TransactionClient): Promise<User> {
      return (tx ?? db).user.update({ where: { id }, data });
    },

    async updateLastLogin(id: string): Promise<void> {
      await db.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
    },

    async updatePassword(id: string, passwordHash: string): Promise<void> {
      await db.user.update({ where: { id }, data: { passwordHash } });
    },

    async updateStatusAndRole(
      id: string,
      data: { status?: 'ACTIVE' | 'SUSPENDED'; role?: 'SEEKER' | 'EMPLOYER' | 'ADMIN' },
      tx?: Prisma.TransactionClient,
    ): Promise<User> {
      return (tx ?? db).user.update({ where: { id }, data });
    },

    async countAll(): Promise<number> {
      return db.user.count();
    },

    async countByRole(role: 'SEEKER' | 'EMPLOYER' | 'ADMIN'): Promise<number> {
      return db.user.count({ where: { role } });
    },

    async countByStatus(status: 'ACTIVE' | 'SUSPENDED'): Promise<number> {
      return db.user.count({ where: { status } });
    },

    async listForAdmin(
      filters: { role?: 'SEEKER' | 'EMPLOYER' | 'ADMIN'; status?: 'ACTIVE' | 'SUSPENDED'; q?: string },
      pagination: Pagination,
    ): Promise<{
      total: number;
      users: Array<User & { _count: { jobs: number; resumes: number; applications: number } }>;
    }> {
      const where: Prisma.UserWhereInput = {
        ...(filters.role ? { role: filters.role } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.q
          ? {
              OR: [
                { name: { contains: filters.q, mode: 'insensitive' } },
                { email: { contains: filters.q, mode: 'insensitive' } },
                { phone: { contains: filters.q, mode: 'insensitive' } },
                { companyName: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [total, users] = await Promise.all([
        db.user.count({ where }),
        db.user.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: { _count: { select: { jobs: true, resumes: true, applications: true } } },
        }),
      ]);
      return { total, users };
    },

    /**
     * Company profile values are denormalised onto jobs and chat threads so
     * listings do not need a join. Keep the copies in one transaction.
     */
    async updateWithCompanyPropagation(
      id: string,
      userData: Prisma.UserUpdateInput,
      propagation: { companyName?: string; companyLogoUrl?: string | null; contactName?: string },
    ): Promise<User> {
      const { companyName, companyLogoUrl, contactName } = propagation;
      return db.$transaction(async (tx) => {
        const user = await tx.user.update({ where: { id }, data: userData });

        const jobData: Prisma.JobUpdateManyMutationInput = {
          ...(companyName ? { companyName } : {}),
          ...(companyLogoUrl !== undefined ? { companyLogoUrl } : {}),
        };
        if (Object.keys(jobData).length > 0) {
          await tx.job.updateMany({ where: { employerId: id }, data: jobData });
        }

        if (companyName || contactName) {
          await tx.chatThread.updateMany({
            where: { employerId: id },
            data: {
              ...(companyName ? { companyName } : {}),
              ...(contactName ? { contactName } : {}),
            },
          });
        }
        return user;
      });
    },

    async listEmployers(
      filters: EmployerListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; employers: Array<User & { _count: { jobs: number } }> }> {
      const where: Prisma.UserWhereInput = {
        role: 'EMPLOYER',
        status: 'ACTIVE',
        companyName: { not: null },
        ...(filters.sector ? { companySector: filters.sector } : {}),
        ...(filters.q
          ? {
              OR: [
                { companyName: { contains: filters.q, mode: 'insensitive' } },
                { companyDescription: { contains: filters.q, mode: 'insensitive' } },
                { companySector: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const [total, employers] = await Promise.all([
        db.user.count({ where }),
        db.user.findMany({
          where,
          orderBy: { createdAt: 'asc' },
          skip: pagination.skip,
          take: pagination.take,
          include: {
            _count: { select: { jobs: { where: { status: 'PUBLISHED' } } } },
          },
        }),
      ]);
      return { total, employers };
    },

    async findEmployerBySlug(companySlug: string): Promise<(User & { _count: { jobs: number } }) | null> {
      return db.user.findFirst({
        where: { role: 'EMPLOYER', status: 'ACTIVE', companySlug },
        include: {
          _count: { select: { jobs: { where: { status: 'PUBLISHED' } } } },
        },
      });
    },

    async getContactDefaults(userId: string): Promise<ContactDefaults | null> {
      return db.user.findUnique({
        where: { id: userId },
        select: { phone: true, email: true },
      });
    },

    async updatePayoutProfile(
      userId: string,
      data: {
        bankName: string | null;
        bankAccountName: string | null;
        bankAccountNumber: string | null;
        bankKhqrUrl: string | null;
      },
      tx?: Prisma.TransactionClient,
    ): Promise<void> {
      await (tx ?? db).user.update({ where: { id: userId }, data });
    },

    async countOwnedRecords(
      userId: string,
      tx?: Prisma.TransactionClient,
    ): Promise<{ jobs: number; resumes: number; applications: number }> {
      const client = tx ?? db;
      const [jobs, resumes, applications] = await Promise.all([
        client.job.count({ where: { employerId: userId } }),
        client.resume.count({ where: { ownerId: userId } }),
        client.application.count({ where: { seekerId: userId } }),
      ]);
      return { jobs, resumes, applications };
    },
  };
}

export type UsersRepository = ReturnType<typeof createUsersRepository>;
