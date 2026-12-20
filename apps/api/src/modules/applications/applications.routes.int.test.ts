import { ApplicationResponseSchema, UploadResponseSchema } from '@repo/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  authHeader,
  createTestApp,
  registerEmployer,
  registerSeeker,
  resetDatabase,
} from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

function multipartFile(filename: string, contentType: string, body: Buffer) {
  const boundary = '----clickworker-application-test-boundary';
  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
  );
  const suffix = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([prefix, body, suffix]),
    contentHeaders: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

async function createPublishedJob(app: AppInstance, token: string): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/v1/jobs',
    headers: authHeader(token),
    payload: {
      title: 'Senior Civil Engineer',
      category: 'Engineering & CAD',
      type: 'FULL_TIME',
      location: 'Phnom Penh',
      description: 'Design and review structural drawings for new projects across Cambodia.',
      requirements: ['AutoCAD'],
      status: 'PUBLISHED',
    },
  });
  expect(response.statusCode).toBe(201);
  return response.json<{ job: { id: string } }>().job.id;
}

async function uploadFile(
  app: AppInstance,
  token: string,
  filename: string,
  mimeType: string,
  body: Buffer,
  query = '',
): Promise<string> {
  const { payload, contentHeaders } = multipartFile(filename, mimeType, body);
  const response = await app.inject({
    method: 'POST',
    url: `/v1/uploads${query}`,
    headers: { ...authHeader(token), ...contentHeaders },
    payload,
  });
  expect(response.statusCode).toBe(201);
  return UploadResponseSchema.parse(response.json()).file.id;
}

describe('applications routes (integration)', () => {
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

  it('prefills skills from the seeker profile and stores an owned CV file', async () => {
    const seeker = await registerSeeker(app, { email: 'app-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'app-employer@test.local' });
    await app.db.user.update({
      where: { id: seeker.userId },
      data: { skills: ['AutoCAD', 'Welding inspection'] },
    });
    const jobId = await createPublishedJob(app, employer.accessToken);
    const cvFileId = await uploadFile(
      app,
      seeker.accessToken,
      'cv.pdf',
      'application/pdf',
      Buffer.from('%PDF-cv'),
    );

    const applied = await app.inject({
      method: 'POST',
      url: `/v1/jobs/${jobId}/apply`,
      headers: authHeader(seeker.accessToken),
      payload: { cvFileId },
    });
    expect(applied.statusCode).toBe(201);
    const body = ApplicationResponseSchema.parse(applied.json());
    expect(body.application).toMatchObject({
      cvFileId,
      skills: ['AutoCAD', 'Welding inspection'],
    });

    const row = await app.db.application.findUniqueOrThrow({
      where: { id: body.application.id },
    });
    expect(row.cvFileId).toBe(cvFileId);
    expect(row.skills).toEqual(['AutoCAD', 'Welding inspection']);
  });

  it('rejects another seeker CV file and non-CV types, and accepts explicit skills', async () => {
    const owner = await registerSeeker(app, { email: 'cv-owner@test.local' });
    const other = await registerSeeker(app, { email: 'cv-other@test.local' });
    const employer = await registerEmployer(app, { email: 'apply-employer@test.local' });
    const jobId = await createPublishedJob(app, employer.accessToken);
    const ownedCvId = await uploadFile(
      app,
      owner.accessToken,
      'owner-cv.pdf',
      'application/pdf',
      Buffer.from('%PDF-owner'),
    );
    const imageId = await uploadFile(
      app,
      other.accessToken,
      'photo.png',
      'image/png',
      Buffer.from('png-bytes'),
      '?kind=IMAGE&visibility=PRIVATE',
    );

    const foreignCv = await app.inject({
      method: 'POST',
      url: `/v1/jobs/${jobId}/apply`,
      headers: authHeader(other.accessToken),
      payload: { cvFileId: ownedCvId },
    });
    expect(foreignCv.statusCode).toBe(403);
    expect(foreignCv.json()).toMatchObject({ error: { code: 'FILE_OWNER_REQUIRED' } });

    const badType = await app.inject({
      method: 'POST',
      url: `/v1/jobs/${jobId}/apply`,
      headers: authHeader(other.accessToken),
      payload: { cvFileId: imageId, skills: ['Site safety'] },
    });
    expect(badType.statusCode).toBe(400);
    expect(badType.json()).toMatchObject({ error: { code: 'UNSUPPORTED_CV_TYPE' } });

    const missing = await app.inject({
      method: 'POST',
      url: `/v1/jobs/${jobId}/apply`,
      headers: authHeader(other.accessToken),
      payload: { cvFileId: 'missing-file', skills: ['Site safety'] },
    });
    expect(missing.statusCode).toBe(404);

    const applied = await app.inject({
      method: 'POST',
      url: `/v1/jobs/${jobId}/apply`,
      headers: authHeader(other.accessToken),
      payload: { skills: ['Site safety'], coverLetter: 'Ready to start' },
    });
    expect(applied.statusCode).toBe(201);
    expect(ApplicationResponseSchema.parse(applied.json()).application).toMatchObject({
      cvFileId: null,
      skills: ['Site safety'],
    });
  });
});
