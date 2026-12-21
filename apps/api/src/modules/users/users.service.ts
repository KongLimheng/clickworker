import {
  AdminProfileUpdateSchema,
  EmployerProfileUpdateSchema,
  normalizePhone,
  SeekerProfileUpdateSchema,
  slugify,
} from '@repo/contracts';
import type { CompanyDto, UserRole as Role } from '@repo/contracts';

import { ConflictError, NotFoundError, ValidationError, formatZodIssues } from '../../shared/errors.js';
import { toPagination } from '../../shared/pagination.js';
import type { UserEntity as User, UserUpdateInput, UsersRepository } from './users.repository.js';
import { serializeCompany } from './users.serializer.js';

export interface CreateUserInput {
  role: 'SEEKER' | 'EMPLOYER';
  email: string | null;
  phone: string | null;
  phoneNormalized: string | null;
  passwordHash: string;
  name: string | null;
  companyName: string | null;
  companySlug: string | null;
  contactName: string | null;
  contactTitle: string | null;
  companySector: string | null;
  companySize: string | null;
  freeResumeUnlocks: number;
}

export function createUsersService(repo: UsersRepository) {
  function parseRoleBody<T>(
    schema: {
      safeParse(
        value: unknown,
      ):
        | { success: true; data: T }
        | { success: false; error: { issues: Parameters<typeof formatZodIssues>[0] } };
    },
    body: unknown,
  ): T {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Request validation failed', 'VALIDATION_ERROR', {
        issues: formatZodIssues(parsed.error.issues),
      });
    }
    return parsed.data;
  }

  async function assertEmailAvailable(email: string, excludeId: string): Promise<void> {
    const existing = await repo.findByEmail(email);
    if (existing && existing.id !== excludeId) {
      throw new ConflictError('That email is already used by another account', 'EMAIL_TAKEN');
    }
  }

  async function assertPhoneAvailable(phoneNormalized: string, excludeId: string): Promise<void> {
    const existing = await repo.findByPhoneNormalized(phoneNormalized);
    if (existing && existing.id !== excludeId) {
      throw new ConflictError('That phone number is already used by another account', 'PHONE_TAKEN');
    }
  }

  const service = {
    findForAuth: repo.findForAuth,
    findUserByEmail: repo.findByEmail,
    findUserByPhoneNormalized: repo.findByPhoneNormalized,
    findByEmailOrPhone: repo.findByEmailOrPhone,
    findByCompanySlug: repo.findByCompanySlug,
    createUser: (input: CreateUserInput): Promise<User> => repo.create(input),
    updateLastLogin: repo.updateLastLogin,
    createRecord: (input: Parameters<UsersRepository['create']>[0]): Promise<User> => repo.create(input),
    async markLogin(id: string): Promise<void> {
      await repo.updateLastLogin(id);
    },
    async updatePassword(id: string, passwordHash: string): Promise<void> {
      await repo.updatePassword(id, passwordHash);
    },
    countOwnedRecords: repo.countOwnedRecords,
    async updatePayoutProfile(
      userId: string,
      data: {
        bankName: string | null;
        bankAccountName: string | null;
        bankAccountNumber: string | null;
        bankKhqrUrl: string | null;
      },
      tx?: Parameters<UsersRepository['findById']>[1],
    ): Promise<void> {
      await repo.updatePayoutProfile(userId, data, tx);
    },
    getContactDefaults: repo.getContactDefaults,

    async getById(id: string): Promise<User> {
      const user = await repo.findById(id);
      if (!user) throw new NotFoundError('User not found');
      return user;
    },

    async getFreeResumeAllowance(id: string): Promise<number> {
      const user = await repo.findById(id);
      if (!user) throw new NotFoundError('User not found');
      return user.freeResumeUnlocks;
    },

    async updateProfile(userId: string, role: Role, body: unknown): Promise<User> {
      const current = await repo.findById(userId);
      if (!current) throw new NotFoundError('User not found');

      if (role === 'SEEKER') {
        const input = parseRoleBody(SeekerProfileUpdateSchema, body);
        const data: UserUpdateInput = {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
          ...(input.telegram !== undefined ? { telegram: input.telegram } : {}),
          ...(input.linkedin !== undefined ? { linkedin: input.linkedin } : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
          ...(input.headline !== undefined ? { headline: input.headline } : {}),
          ...(input.preferredWorkType !== undefined ? { preferredWorkType: input.preferredWorkType } : {}),
          ...(input.skills !== undefined ? { skills: input.skills } : {}),
          ...(input.languages !== undefined ? { languages: input.languages } : {}),
          ...(input.yearsExperience !== undefined ? { yearsExperience: input.yearsExperience } : {}),
          ...(input.bankName !== undefined ? { bankName: input.bankName } : {}),
          ...(input.bankAccountName !== undefined ? { bankAccountName: input.bankAccountName } : {}),
          ...(input.bankAccountNumber !== undefined ? { bankAccountNumber: input.bankAccountNumber } : {}),
          ...(input.bankKhqrUrl !== undefined ? { bankKhqrUrl: input.bankKhqrUrl } : {}),
        };

        if (input.email !== undefined) {
          await assertEmailAvailable(input.email, userId);
          data.email = input.email;
        }
        if (input.phone !== undefined) {
          const normalized = normalizePhone(input.phone);
          await assertPhoneAvailable(normalized, userId);
          data.phone = input.phone;
          data.phoneNormalized = normalized;
        }

        return repo.update(userId, data);
      }

      if (role === 'EMPLOYER') {
        const input = parseRoleBody(EmployerProfileUpdateSchema, body);
        const data: UserUpdateInput = {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.companyLogoUrl !== undefined ? { companyLogoUrl: input.companyLogoUrl } : {}),
          ...(input.contactTitle !== undefined ? { contactTitle: input.contactTitle } : {}),
          ...(input.companySector !== undefined ? { companySector: input.companySector } : {}),
          ...(input.companySize !== undefined ? { companySize: input.companySize } : {}),
          ...(input.companyAddress !== undefined ? { companyAddress: input.companyAddress } : {}),
          ...(input.companyWebsite !== undefined ? { companyWebsite: input.companyWebsite } : {}),
          ...(input.companyDescription !== undefined ? { companyDescription: input.companyDescription } : {}),
        };

        if (input.email !== undefined) {
          await assertEmailAvailable(input.email, userId);
          data.email = input.email;
        }
        if (input.phone !== undefined) {
          const normalized = normalizePhone(input.phone);
          await assertPhoneAvailable(normalized, userId);
          data.phone = input.phone;
          data.phoneNormalized = normalized;
        }

        if (input.companyName !== undefined && input.companyName !== current.companyName) {
          const baseSlug = slugify(input.companyName) || `company-${Date.now().toString(36)}`;
          const taken = await repo.findByCompanySlug(baseSlug, userId);
          if (taken) {
            throw new ConflictError('Another employer already uses that company name', 'COMPANY_EXISTS');
          }
          data.companyName = input.companyName;
          data.companySlug = baseSlug;
        }

        if (input.contactName !== undefined) data.contactName = input.contactName;

        return repo.updateWithCompanyPropagation(userId, data, {
          ...(input.companyName !== undefined ? { companyName: input.companyName } : {}),
          ...(input.companyLogoUrl !== undefined ? { companyLogoUrl: input.companyLogoUrl } : {}),
          ...(input.contactName !== undefined ? { contactName: input.contactName } : {}),
        });
      }

      const input = parseRoleBody(AdminProfileUpdateSchema, body);
      const data: UserUpdateInput = {
        ...(input.name !== undefined ? { name: input.name } : {}),
      };
      if (input.email !== undefined) {
        await assertEmailAvailable(input.email, userId);
        data.email = input.email;
      }
      if (input.phone !== undefined) {
        const normalized = normalizePhone(input.phone);
        await assertPhoneAvailable(normalized, userId);
        data.phone = input.phone;
        data.phoneNormalized = normalized;
      }
      return repo.update(userId, data);
    },

    async getPublicProfile(id: string) {
      const user = await repo.findById(id);
      // Non-employer accounts look the same as unknown ids so ids cannot be probed by role.
      if (!user || user.role !== 'EMPLOYER') {
        throw new NotFoundError('User not found');
      }
      return {
        id: user.id,
        role: user.role,
        companyName: user.companyName,
        companySlug: user.companySlug,
      };
    },

    async listCompanies(
      query: {
        page: number;
        limit: number;
        q?: string;
        sector?: string;
      },
      options: { includeContact?: boolean } = {},
    ): Promise<{ data: CompanyDto[]; total: number }> {
      const { total, employers } = await repo.listEmployers(
        { ...(query.q ? { q: query.q } : {}), ...(query.sector ? { sector: query.sector } : {}) },
        toPagination(query),
      );
      const includeContact = options.includeContact ?? true;
      return {
        data: employers.map((employer) => serializeCompany(employer, { includeContact })),
        total,
      };
    },

    async getCompanyBySlug(slug: string, options: { includeContact?: boolean } = {}): Promise<CompanyDto> {
      const employer = await repo.findEmployerBySlug(slug);
      if (!employer) throw new NotFoundError('Company not found');
      return serializeCompany(employer, { includeContact: options.includeContact ?? true });
    },

    async listForAdmin(
      filters: { role?: 'SEEKER' | 'EMPLOYER' | 'ADMIN'; status?: 'ACTIVE' | 'SUSPENDED'; q?: string },
      page: { page: number; limit: number },
    ) {
      return repo.listForAdmin(filters, toPagination(page));
    },

    async adminUpdate(
      actorId: string,
      userId: string,
      input: { status?: 'ACTIVE' | 'SUSPENDED'; role?: 'SEEKER' | 'EMPLOYER' | 'ADMIN' },
      tx?: Parameters<UsersRepository['findById']>[1],
    ): Promise<{ user: User; suspended: boolean }> {
      if (Object.keys(input).length === 0) {
        throw new ValidationError('Provide a status or role to update', 'EMPTY_UPDATE');
      }
      if (userId === actorId && input.status === 'SUSPENDED') {
        throw new ValidationError('You cannot suspend your own administrator account', 'CANNOT_SUSPEND_SELF');
      }
      const user = await repo.findById(userId, tx);
      if (!user) throw new NotFoundError('User not found');

      if (input.role && input.role !== user.role) {
        const owned = await repo.countOwnedRecords(userId, tx);
        if (owned.jobs + owned.resumes + owned.applications > 0) {
          throw new ConflictError(
            'This account already owns jobs, resumes or applications. Changing its role would orphan that data.',
            'ROLE_CHANGE_BLOCKED',
          );
        }
      }

      const updated = await repo.updateStatusAndRole(userId, input, tx);
      return { user: updated, suspended: input.status === 'SUSPENDED' };
    },

    async counts() {
      const [total, seekers, employers, suspended] = await Promise.all([
        repo.countAll(),
        repo.countByRole('SEEKER'),
        repo.countByRole('EMPLOYER'),
        repo.countByStatus('SUSPENDED'),
      ]);
      return { total, seekers, employers, suspended, admins: total - seekers - employers };
    },
  };

  return service;
}

export type UsersService = ReturnType<typeof createUsersService>;
