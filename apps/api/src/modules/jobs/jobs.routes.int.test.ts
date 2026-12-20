import { JobResponseSchema } from '@repo/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { authHeader, createTestApp, registerEmployer, resetDatabase } from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

function createJobPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Senior Civil Engineer',
    category: 'Engineering & CAD',
    type: 'FULL_TIME',
    location: 'Phnom Penh',
    description: 'Design and review structural drawings for new projects across Cambodia.',
    requirements: ['AutoCAD'],
    benefits: ['Health insurance'],
    status: 'PUBLISHED',
    ...overrides,
  };
}

describe('jobs routes (integration)', () => {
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

  it('creates, updates and serves the optional job cover image', async () => {
    const employer = await registerEmployer(app, { email: 'cover-employer@test.local' });

    const created = await app.inject({
      method: 'POST',
      url: '/v1/jobs',
      headers: authHeader(employer.accessToken),
      payload: createJobPayload({ coverUrl: 'https://cdn.example/job-cover-1.jpg' }),
    });
    expect(created.statusCode).toBe(201);
    const createdBody = JobResponseSchema.parse(created.json());
    expect(createdBody.job.coverUrl).toBe('https://cdn.example/job-cover-1.jpg');

    const jobId = createdBody.job.id;
    const updated = await app.inject({
      method: 'PATCH',
      url: `/v1/jobs/${jobId}`,
      headers: authHeader(employer.accessToken),
      payload: { coverUrl: 'https://cdn.example/job-cover-2.jpg' },
    });
    expect(updated.statusCode).toBe(200);
    expect(JobResponseSchema.parse(updated.json()).job.coverUrl).toBe('https://cdn.example/job-cover-2.jpg');

    const publicJob = await app.inject({ method: 'GET', url: `/v1/jobs/${jobId}` });
    expect(publicJob.statusCode).toBe(200);
    expect(JobResponseSchema.parse(publicJob.json()).job.coverUrl).toBe(
      'https://cdn.example/job-cover-2.jpg',
    );

    const cleared = await app.inject({
      method: 'PATCH',
      url: `/v1/jobs/${jobId}`,
      headers: authHeader(employer.accessToken),
      payload: { coverUrl: null },
    });
    expect(cleared.statusCode).toBe(200);
    expect(JobResponseSchema.parse(cleared.json()).job.coverUrl).toBeNull();

    const invalid = await app.inject({
      method: 'POST',
      url: '/v1/jobs',
      headers: authHeader(employer.accessToken),
      payload: createJobPayload({ coverUrl: 'not-a-url' }),
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});
