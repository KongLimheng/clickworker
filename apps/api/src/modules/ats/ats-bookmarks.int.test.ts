import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  authHeader,
  createAdmin,
  createTestApp,
  registerEmployer,
  registerSeeker,
  resetDatabase,
  type TestSession,
} from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

async function seedPublishedResume(app: AppInstance, ownerId: string): Promise<string> {
  const resume = await app.db.resume.create({
    data: {
      ownerId,
      applicantName: 'Sokha Chan',
      headline: 'Senior Engineer',
      category: 'Engineering & CAD',
      workType: 'FULL_TIME',
      location: 'Phnom Penh',
      yearsExperience: 5,
      skills: ['AutoCAD', 'SolidWorks'],
      languages: ['Khmer', 'English'],
      summary: 'Experienced engineer',
      phone: '012345678',
      email: 'sokha@test.local',
      status: 'AVAILABLE',
      published: true,
      approval: 'APPROVED',
      publishedAt: new Date(),
    },
    select: { id: true },
  });
  return resume.id;
}

function createJobPayload(title: string) {
  return {
    title,
    category: 'Engineering & CAD',
    type: 'FULL_TIME',
    location: 'Phnom Penh',
    description: 'Design and review structural drawings for new projects.',
    requirements: ['AutoCAD', 'SolidWorks'],
    benefits: ['Health insurance'],
    status: 'PUBLISHED',
  };
}

describe('purchases, bookmarks and ATS flows (integration)', () => {
  let app: AppInstance;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.db);
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces unlock-before-bookmark and keeps DELETE idempotent', async () => {
    const seeker = await registerSeeker(app, { email: 'seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const locked = await app.inject({
      method: 'POST',
      url: `/v1/resumes/${resumeId}/bookmark`,
      headers: authHeader(employer.accessToken),
    });
    expect(locked.statusCode).toBe(403);
    expect(locked.json()).toMatchObject({ error: { code: 'RESUME_LOCKED' } });

    const removed = await app.inject({
      method: 'DELETE',
      url: `/v1/resumes/${resumeId}/bookmark`,
      headers: authHeader(employer.accessToken),
    });
    expect(removed.statusCode).toBe(204);
  });

  it('creates a free unlock once per idempotency key and then allows bookmarking', async () => {
    const seeker = await registerSeeker(app, { email: 'seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const payload = { resumeId };
    const headers = {
      ...authHeader(employer.accessToken),
      'idempotency-key': 'free-unlock-1',
    };
    const first = await app.inject({
      method: 'POST',
      url: '/v1/purchases/free',
      headers,
      payload,
    });
    expect(first.statusCode).toBe(201);
    const firstBody = first.json<{
      purchase: { id: string; status: string; free: boolean };
      freeUnlocksLeft: number;
    }>();
    expect(firstBody.purchase.status).toBe('FREE');
    expect(firstBody.purchase.free).toBe(true);
    expect(firstBody.freeUnlocksLeft).toBe(4);

    const replay = await app.inject({
      method: 'POST',
      url: '/v1/purchases/free',
      headers,
      payload,
    });
    expect(replay.statusCode).toBe(201);
    expect(replay.json()).toMatchObject({
      purchase: { id: firstBody.purchase.id },
      freeUnlocksLeft: 4,
    });

    const again = await app.inject({
      method: 'POST',
      url: '/v1/purchases/free',
      headers: { ...authHeader(employer.accessToken), 'idempotency-key': 'free-unlock-2' },
      payload,
    });
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ error: { code: 'ALREADY_UNLOCKED' } });

    const bookmark = await app.inject({
      method: 'POST',
      url: `/v1/resumes/${resumeId}/bookmark`,
      headers: authHeader(employer.accessToken),
    });
    expect(bookmark.statusCode).toBe(204);

    const status = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}/bookmark`,
      headers: authHeader(employer.accessToken),
    });
    expect(status.statusCode).toBe(200);
    expect(status.json()).toMatchObject({ bookmarked: true, unlocked: true });
  });

  it('requires an unlock for ATS candidates and rejects duplicate pipeline scopes', async () => {
    const seeker = await registerSeeker(app, { email: 'seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const locked = await app.inject({
      method: 'POST',
      url: '/v1/ats/candidates',
      headers: authHeader(employer.accessToken),
      payload: { resumeId, stage: 'APPLIED', score: 80 },
    });
    expect(locked.statusCode).toBe(403);
    expect(locked.json()).toMatchObject({ error: { code: 'RESUME_LOCKED' } });

    const unlock = await app.inject({
      method: 'POST',
      url: '/v1/purchases/free',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(unlock.statusCode).toBe(201);

    const jobResponse = await app.inject({
      method: 'POST',
      url: '/v1/jobs',
      headers: authHeader(employer.accessToken),
      payload: createJobPayload('Senior Design Engineer'),
    });
    expect(jobResponse.statusCode).toBe(201);
    const jobId = jobResponse.json<{ job: { id: string } }>().job.id;

    const created = await app.inject({
      method: 'POST',
      url: '/v1/ats/candidates',
      headers: authHeader(employer.accessToken),
      payload: { resumeId, jobId, stage: 'APPLIED', score: 85 },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      candidate: { jobId, stage: 'APPLIED', resume: { id: resumeId } },
    });
    expect(JSON.stringify(created.json())).not.toContain('scopeKey');

    const duplicate = await app.inject({
      method: 'POST',
      url: '/v1/ats/candidates',
      headers: authHeader(employer.accessToken),
      payload: { resumeId, jobId, stage: 'APPLIED' },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ error: { code: 'CANDIDATE_EXISTS' } });

    const board = await app.inject({
      method: 'POST',
      url: '/v1/ats/candidates',
      headers: authHeader(employer.accessToken),
      payload: { resumeId, stage: 'APPLIED' },
    });
    expect(board.statusCode).toBe(201);

    const duplicateBoard = await app.inject({
      method: 'POST',
      url: '/v1/ats/candidates',
      headers: authHeader(employer.accessToken),
      payload: { resumeId, stage: 'SKILL_SCREENED' },
    });
    expect(duplicateBoard.statusCode).toBe(409);
    expect(duplicateBoard.json()).toMatchObject({ error: { code: 'CANDIDATE_EXISTS' } });
  });

  it('suspends an employer, unpublishes their jobs and invalidates active sessions', async () => {
    const employer: TestSession = await registerEmployer(app, { email: 'suspend@test.local' });
    await createAdmin(app);

    const jobResponse = await app.inject({
      method: 'POST',
      url: '/v1/jobs',
      headers: authHeader(employer.accessToken),
      payload: createJobPayload('Civil Site Engineer'),
    });
    expect(jobResponse.statusCode).toBe(201);
    const jobId = jobResponse.json<{ job: { id: string } }>().job.id;

    const adminResponse = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { identifier: 'admin@test.local', password: 'Admin1234' },
    });
    expect(adminResponse.statusCode).toBe(200);
    const adminToken = adminResponse.json<{ accessToken: string }>().accessToken;

    const suspend = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/users/${employer.userId}`,
      headers: authHeader(adminToken),
      payload: { status: 'SUSPENDED' },
    });
    expect(suspend.statusCode).toBe(200);
    expect(suspend.json()).toMatchObject({ user: { status: 'SUSPENDED' } });

    const me = await app.inject({
      method: 'GET',
      url: '/v1/auth/me',
      headers: authHeader(employer.accessToken),
    });
    expect(me.statusCode).toBe(401);

    const publicJob = await app.inject({ method: 'GET', url: `/v1/jobs/${jobId}` });
    expect(publicJob.statusCode).toBe(404);

    const login = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { identifier: 'suspend@test.local', password: 'Passw0rd1' },
    });
    expect(login.statusCode).toBe(403);
    expect(login.json()).toMatchObject({ error: { code: 'ACCOUNT_SUSPENDED' } });
  });
});
