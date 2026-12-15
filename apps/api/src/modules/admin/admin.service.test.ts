import type { Prisma } from '@repo/db';
import { describe, expect, it, vi } from 'vitest';

import { auditContext, fake } from '../../test/helpers/fakes.js';
import type { ApplicationsService } from '../applications/applications.service.js';
import type { AuditService } from '../audit/audit.service.js';
import type { AuthService } from '../auth/auth.service.js';
import type { JobsService } from '../jobs/jobs.service.js';
import type { PayoutsService } from '../payouts/payouts.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import type { AdminRepository } from './admin.repository.js';
import { createAdminService } from './admin.service.js';

type Tx = Prisma.TransactionClient;
type UserRecord = Awaited<ReturnType<UsersService['getById']>>;

function userRecord(overrides: Partial<UserRecord> = {}): UserRecord {
  return {
    ...fake<UserRecord>({
      id: 'user-1',
      role: 'EMPLOYER',
      status: 'SUSPENDED',
      email: 'employer@test.local',
      phone: null,
      name: 'Test Employer',
      photoUrl: null,
      telegram: null,
      linkedin: null,
      location: null,
      headline: null,
      preferredWorkType: null,
      skills: [],
      languages: [],
      yearsExperience: null,
      companyName: 'Acme',
      companySlug: 'acme',
      companyLogoUrl: null,
      contactName: 'Test Employer',
      contactTitle: null,
      companySector: null,
      companySize: null,
      companyAddress: null,
      companyWebsite: null,
      companyDescription: null,
      lastLoginAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      freeResumeUnlocks: 5,
    }),
    ...overrides,
  };
}

function setup(options: { suspended?: boolean } = {}) {
  const tx = fake<Tx>({});
  const transaction: AdminRepository['transaction'] = async (fn) => fn(tx);
  const repo = fake<AdminRepository>({ transaction });
  const calls: string[] = [];

  const adminUpdate = vi.fn<UsersService['adminUpdate']>(async () => {
    calls.push('users.adminUpdate');
    return { user: userRecord(), suspended: options.suspended ?? true };
  });
  const users = fake<UsersService>({ adminUpdate });
  const revokeAllSessions = vi.fn<AuthService['revokeAllSessions']>(async () => {
    calls.push('auth.revokeAllSessions');
  });
  const auth = fake<AuthService>({ revokeAllSessions });
  const unpublishAllByEmployer = vi.fn<JobsService['unpublishAllByEmployer']>(async () => {
    calls.push('jobs.unpublishAllByEmployer');
    return 2;
  });
  const jobs = fake<JobsService>({ unpublishAllByEmployer });
  const unpublishAllByOwner = vi.fn<ResumesService['unpublishAllByOwner']>(async () => {
    calls.push('resumes.unpublishAllByOwner');
    return 1;
  });
  const resumes = fake<ResumesService>({ unpublishAllByOwner });
  const auditRecord = vi.fn(async () => undefined);
  const audit = fake<AuditService>({ record: auditRecord });

  const service = createAdminService({
    repo,
    users,
    jobs,
    resumes,
    applications: fake<ApplicationsService>({}),
    purchases: fake<PurchasesService>({}),
    payouts: fake<PayoutsService>({}),
    audit,
    auth,
  });

  return {
    service,
    tx,
    adminUpdate,
    revokeAllSessions,
    unpublishAllByEmployer,
    unpublishAllByOwner,
    auditRecord,
    calls,
  };
}

const context = auditContext({ actorId: 'admin-1' });

describe('admin service', () => {
  it('suspends an employer and revokes sessions/unpublishes records in one transaction', async () => {
    const {
      service,
      tx,
      adminUpdate,
      revokeAllSessions,
      unpublishAllByEmployer,
      unpublishAllByOwner,
      auditRecord,
      calls,
    } = setup({ suspended: true });

    const result = await service.updateUser('admin-1', 'user-1', { status: 'SUSPENDED' }, context);

    expect(adminUpdate).toHaveBeenCalledWith('admin-1', 'user-1', { status: 'SUSPENDED' }, tx);
    expect(revokeAllSessions).toHaveBeenCalledWith('user-1', tx);
    expect(unpublishAllByEmployer).toHaveBeenCalledWith('user-1', tx);
    expect(unpublishAllByOwner).toHaveBeenCalledWith('user-1', tx);
    expect(calls).toEqual([
      'users.adminUpdate',
      'auth.revokeAllSessions',
      'jobs.unpublishAllByEmployer',
      'resumes.unpublishAllByOwner',
    ]);
    expect(result.user.status).toBe('SUSPENDED');
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ADMIN_USER_SUSPENDED', entityId: 'user-1' }),
    );
  });

  it('does not revoke sessions or unpublish content for a non-suspending update', async () => {
    const { service, revokeAllSessions, unpublishAllByEmployer, unpublishAllByOwner } = setup({
      suspended: false,
    });

    await service.updateUser('admin-1', 'user-1', { role: 'SEEKER' }, context);

    expect(revokeAllSessions).not.toHaveBeenCalled();
    expect(unpublishAllByEmployer).not.toHaveBeenCalled();
    expect(unpublishAllByOwner).not.toHaveBeenCalled();
  });
});
