import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  authHeader,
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

async function unlockWithFreeAllowance(
  app: AppInstance,
  employer: TestSession,
  resumeId: string,
  key: string,
): Promise<void> {
  const unlocked = await app.inject({
    method: 'POST',
    url: '/v1/purchases/free',
    headers: { ...authHeader(employer.accessToken), 'idempotency-key': key },
    payload: { resumeId },
  });
  expect(unlocked.statusCode).toBe(201);
}

describe('selections routes (integration)', () => {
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

  it('requires an employer session, a valid body, and an active unlock', async () => {
    const seeker = await registerSeeker(app, { email: 'sel-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'sel-employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const anonymous = await app.inject({ method: 'GET', url: '/v1/selections' });
    expect(anonymous.statusCode).toBe(401);

    const asSeeker = await app.inject({
      method: 'GET',
      url: '/v1/selections',
      headers: authHeader(seeker.accessToken),
    });
    expect(asSeeker.statusCode).toBe(403);

    const invalid = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employer.accessToken),
      payload: {},
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const locked = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(locked.statusCode).toBe(403);
    expect(locked.json()).toMatchObject({ error: { code: 'SELECTION_UNLOCK_REQUIRED' } });
  });

  it('selects idempotently and hiring marks the resume HIRED and locks the selection', async () => {
    const seeker = await registerSeeker(app, { email: 'sel2-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'sel2-employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);
    await unlockWithFreeAllowance(app, employer, resumeId, 'sel-unlock-1');

    const first = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(first.statusCode).toBe(201);
    const selectionId = first.json<{ selection: { id: string; status: string; resumeId: string } }>()
      .selection.id;
    expect(first.json().selection).toMatchObject({ status: 'SELECTED', resumeId });

    const replay = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(replay.statusCode).toBe(201);
    expect(replay.json().selection.id).toBe(selectionId);
    expect(await app.db.selection.count()).toBe(1);

    const list = await app.inject({
      method: 'GET',
      url: '/v1/selections',
      headers: authHeader(employer.accessToken),
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().selections).toHaveLength(1);
    expect(list.json().selections[0]).toMatchObject({ id: selectionId, status: 'SELECTED' });

    const hired = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'HIRED' },
    });
    expect(hired.statusCode).toBe(200);
    expect(hired.json().selection.status).toBe('HIRED');
    expect((await app.db.resume.findUniqueOrThrow({ where: { id: resumeId } })).status).toBe('HIRED');

    const withdraw = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'WITHDRAWN' },
    });
    expect(withdraw.statusCode).toBe(400);
    expect(withdraw.json()).toMatchObject({ error: { code: 'SELECTION_HIRED' } });

    const remove = await app.inject({
      method: 'DELETE',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
    });
    expect(remove.statusCode).toBe(400);
    expect(remove.json()).toMatchObject({ error: { code: 'SELECTION_HIRED' } });
  });

  it('supports withdraw, reactivation, delete, and employer ownership scoping', async () => {
    const seeker = await registerSeeker(app, { email: 'sel3-seeker@test.local' });
    const employerA = await registerEmployer(app, { email: 'sel3-employer-a@test.local' });
    const employerB = await registerEmployer(app, {
      email: 'sel3-employer-b@test.local',
      companyName: 'Employer B Co',
    });
    const resumeId = await seedPublishedResume(app, seeker.userId);
    await unlockWithFreeAllowance(app, employerA, resumeId, 'sel-unlock-a');
    await unlockWithFreeAllowance(app, employerB, resumeId, 'sel-unlock-b');

    const created = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employerA.accessToken),
      payload: { resumeId },
    });
    const selectionId = created.json<{ selection: { id: string } }>().selection.id;

    const forbiddenUpdate = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employerB.accessToken),
      payload: { status: 'WITHDRAWN' },
    });
    expect(forbiddenUpdate.statusCode).toBe(403);
    expect(forbiddenUpdate.json()).toMatchObject({
      error: { code: 'SELECTION_OWNER_REQUIRED' },
    });

    const forbiddenDelete = await app.inject({
      method: 'DELETE',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employerB.accessToken),
    });
    expect(forbiddenDelete.statusCode).toBe(403);

    const withdrawn = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employerA.accessToken),
      payload: { status: 'WITHDRAWN' },
    });
    expect(withdrawn.statusCode).toBe(200);
    expect(withdrawn.json().selection.status).toBe('WITHDRAWN');

    const reactivated = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employerA.accessToken),
      payload: { resumeId },
    });
    expect(reactivated.statusCode).toBe(201);
    expect(reactivated.json().selection).toMatchObject({ id: selectionId, status: 'SELECTED' });

    const removed = await app.inject({
      method: 'DELETE',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employerA.accessToken),
    });
    expect(removed.statusCode).toBe(204);
    expect(await app.db.selection.count()).toBe(0);
  });

  it('blocks re-selecting or hiring after the unlock is refunded while withdraw stays open', async () => {
    const seeker = await registerSeeker(app, { email: 'sel4-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'sel4-employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);
    await unlockWithFreeAllowance(app, employer, resumeId, 'sel-unlock-4a');

    const created = await app.inject({
      method: 'POST',
      url: '/v1/selections',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    const selectionId = created.json<{ selection: { id: string } }>().selection.id;

    const withdraw = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'WITHDRAWN' },
    });
    expect(withdraw.statusCode).toBe(200);

    await app.db.purchase.updateMany({
      where: { employerId: employer.userId, resumeId },
      data: { status: 'REFUNDED', activeKey: null },
    });

    const reactivate = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'SELECTED' },
    });
    expect(reactivate.statusCode).toBe(403);
    expect(reactivate.json()).toMatchObject({ error: { code: 'SELECTION_UNLOCK_REQUIRED' } });
    expect((await app.db.selection.findUniqueOrThrow({ where: { id: selectionId } })).status).toBe(
      'WITHDRAWN',
    );

    const hire = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'HIRED' },
    });
    expect(hire.statusCode).toBe(403);
    expect(hire.json()).toMatchObject({ error: { code: 'SELECTION_UNLOCK_REQUIRED' } });

    await unlockWithFreeAllowance(app, employer, resumeId, 'sel-unlock-4b');
    const reactivated = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'SELECTED' },
    });
    expect(reactivated.statusCode).toBe(200);
    expect(reactivated.json().selection.status).toBe('SELECTED');

    await app.db.purchase.updateMany({
      where: { employerId: employer.userId, resumeId, status: { in: ['PAID', 'FREE'] } },
      data: { status: 'REFUNDED', activeKey: null },
    });
    const withdrawAfterRefund = await app.inject({
      method: 'PATCH',
      url: `/v1/selections/${selectionId}`,
      headers: authHeader(employer.accessToken),
      payload: { status: 'WITHDRAWN' },
    });
    expect(withdrawAfterRefund.statusCode).toBe(200);
    expect(withdrawAfterRefund.json().selection.status).toBe('WITHDRAWN');
  });
});
