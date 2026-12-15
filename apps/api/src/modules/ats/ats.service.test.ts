import { describe, expect, it, vi } from 'vitest';

import type { Actor } from '../../shared/types.js';
import { auditContext, fake } from '../../test/helpers/fakes.js';
import type { ApplicationsService } from '../applications/applications.service.js';
import type { AuditService } from '../audit/audit.service.js';
import type { JobsService } from '../jobs/jobs.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import { createAtsService } from './ats.service.js';
import type { AtsCandidateRecord, AtsRepository, AtsTransaction } from './ats.repository.js';

const employer: Actor = { id: 'employer-1', role: 'EMPLOYER' };
type ResumeRecord = Awaited<ReturnType<ResumesService['getRecord']>>;

function candidateRecord(overrides: Partial<AtsCandidateRecord> = {}): AtsCandidateRecord {
  return {
    ...fake<AtsCandidateRecord>({
      id: 'candidate-1',
      employerId: 'employer-1',
      resumeId: 'resume-1',
      jobId: 'job-1',
      applicationId: null,
      stage: 'APPLIED',
      score: 80,
      tag: 'Talent Board',
      note: null,
      scopeKey: 'employer-1:resume-1:job-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      resume: fake<NonNullable<AtsCandidateRecord['resume']>>({
        id: 'resume-1',
        headline: 'Frontend Engineer',
        applicantName: 'Sokha Chan',
        photoUrl: null,
        category: 'Information Technology & Software',
        location: 'Phnom Penh',
      }),
      job: null,
      employer: { id: 'employer-1', companyName: 'Acme', contactName: 'Vet Por' },
    }),
    ...overrides,
  };
}

type JobRecord = Awaited<ReturnType<JobsService['getRecord']>>;

function setup(options: { unlocked?: boolean; job?: JobRecord | null } = {}) {
  const tx = fake<AtsTransaction>({});
  const findByScopeKey = vi.fn<AtsRepository['findByScopeKey']>(async () => null);
  const findById = vi.fn<AtsRepository['findById']>(async () => candidateRecord());
  const create = vi.fn<AtsRepository['create']>(async (data) =>
    candidateRecord({
      employerId: data.employerId,
      resumeId: data.resumeId,
      jobId: data.jobId ?? null,
      scopeKey: data.scopeKey,
      stage: data.stage,
    }),
  );
  const update = vi.fn<AtsRepository['update']>(async (_id, data) =>
    candidateRecord({
      stage: typeof data.stage === 'string' ? data.stage : 'APPLIED',
      applicationId: 'app-1',
    }),
  );
  const remove = vi.fn<AtsRepository['remove']>(async () => undefined);
  const findApplicationByJobAndSeeker = vi.fn<AtsRepository['findApplicationByJobAndSeeker']>(
    async () => null,
  );
  let transactionCalls = 0;
  const transaction: AtsRepository['transaction'] = async (fn) => {
    transactionCalls += 1;
    return fn(tx);
  };
  const repo = fake<AtsRepository>({
    findByScopeKey,
    findById,
    create,
    update,
    remove,
    findApplicationByJobAndSeeker,
    transaction,
  });

  const jobRecord =
    options.job === undefined
      ? fake<JobRecord>({ id: 'job-1', employerId: 'employer-1', title: 'Frontend Engineer' })
      : options.job;
  const jobs = fake<JobsService>({
    getRecord: vi.fn<JobsService['getRecord']>(async (id) => {
      if (!jobRecord) throw new Error('No job configured');
      return { ...jobRecord, id };
    }),
  });
  const resumeRecord = fake<ResumeRecord>({
    id: 'resume-1',
    ownerId: 'seeker-1',
    published: true,
    approval: 'APPROVED',
    status: 'AVAILABLE',
  });
  const resumes = fake<ResumesService>({
    getRecord: vi.fn<ResumesService['getRecord']>(async () => resumeRecord),
    markHired: vi.fn<ResumesService['markHired']>(async () => undefined),
  });
  const hasActiveUnlock = vi.fn(async () => options.unlocked ?? true);
  const purchases = fake<PurchasesService>({ hasActiveUnlock });
  const users = fake<UsersService>({
    getById: vi.fn(async () =>
      fake<Awaited<ReturnType<UsersService['getById']>>>({
        id: 'employer-1',
        companyName: 'Acme',
        contactName: 'Vet Por',
      }),
    ),
  });
  const audit = fake<AuditService>({ record: vi.fn(async () => undefined) });
  const syncStageFromAts = vi.fn(async () => undefined);
  const applications = fake<ApplicationsService>({ syncStageFromAts });

  const service = createAtsService({
    repo,
    jobs,
    resumes,
    purchases,
    users,
    audit,
    applications,
  });

  return {
    service,
    repo,
    tx,
    findById,
    findByScopeKey,
    create,
    update,
    transactionCalls: () => transactionCalls,
    hasActiveUnlock,
    syncStageFromAts,
    resumes,
    audit,
  };
}

describe('ats service', () => {
  it('refuses a new candidate when the target scope key is already occupied', async () => {
    const { service, findByScopeKey, create } = setup();
    findByScopeKey.mockResolvedValueOnce({ id: 'existing-candidate' });

    await expect(
      service.create(employer, { resumeId: 'resume-1', jobId: 'job-1', stage: 'APPLIED' }, auditContext()),
    ).rejects.toMatchObject({ code: 'CANDIDATE_EXISTS', statusCode: 409 });

    expect(findByScopeKey).toHaveBeenCalledWith('employer-1:resume-1:job-1');
    expect(create).not.toHaveBeenCalled();
  });

  it('uses the "none" scope segment when adding a resume to the talent board', async () => {
    const { service, findByScopeKey, create } = setup();

    await service.create(employer, { resumeId: 'resume-1', stage: 'APPLIED' }, auditContext());

    expect(findByScopeKey).toHaveBeenCalledWith('employer-1:resume-1:none');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        employerId: 'employer-1',
        resumeId: 'resume-1',
        jobId: null,
        scopeKey: 'employer-1:resume-1:none',
      }),
    );
  });

  it('requires an active unlock before an employer can add a resume', async () => {
    const { service, hasActiveUnlock, create } = setup({ unlocked: false });

    await expect(
      service.create(employer, { resumeId: 'resume-1', stage: 'APPLIED' }, auditContext()),
    ).rejects.toMatchObject({ code: 'RESUME_LOCKED', statusCode: 403 });

    expect(hasActiveUnlock).toHaveBeenCalledWith('employer-1', 'resume-1');
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects moving a candidate onto a job pipeline already occupied by another candidate', async () => {
    const { service, findByScopeKey, transactionCalls } = setup();
    findByScopeKey.mockResolvedValueOnce({ id: 'other-candidate' });

    await expect(
      service.update(employer, 'candidate-1', { jobId: 'job-2' }, auditContext()),
    ).rejects.toMatchObject({ code: 'CANDIDATE_EXISTS', statusCode: 409 });

    expect(findByScopeKey).toHaveBeenCalledWith('employer-1:resume-1:job-2');
    expect(transactionCalls()).toBe(0);
  });

  it('syncs the linked application stage inside the update transaction', async () => {
    const { service, update, transactionCalls, tx, syncStageFromAts } = setup();

    const result = await service.update(employer, 'candidate-1', { stage: 'INTERVIEW' }, auditContext());

    expect(transactionCalls()).toBe(1);
    expect(update).toHaveBeenCalledWith('candidate-1', expect.objectContaining({ stage: 'INTERVIEW' }), tx);
    expect(syncStageFromAts).toHaveBeenCalledWith('app-1', 'INTERVIEW', tx);
    expect(result.stage).toBe('INTERVIEW');
  });

  it('marks the resume as hired when the candidate reaches HIRED and blocks deletion', async () => {
    const { service, resumes, update, findById } = setup();
    update.mockResolvedValueOnce(candidateRecord({ stage: 'HIRED', applicationId: null }));

    await service.update(employer, 'candidate-1', { stage: 'HIRED' }, auditContext());
    expect(resumes.markHired).toHaveBeenCalledWith('resume-1', expect.anything());

    findById.mockResolvedValueOnce(candidateRecord({ stage: 'HIRED' }));
    await expect(service.remove(employer, 'candidate-1', auditContext())).rejects.toMatchObject({
      code: 'CANDIDATE_HIRED',
      statusCode: 400,
    });
  });

  it("blocks managing another employer's candidate", async () => {
    const { service } = setup();
    const otherEmployer: Actor = { id: 'employer-2', role: 'EMPLOYER' };

    await expect(
      service.update(otherEmployer, 'candidate-1', { tag: 'Shortlist' }, auditContext()),
    ).rejects.toMatchObject({ code: 'ATS_OWNER_REQUIRED', statusCode: 403 });
  });
});
