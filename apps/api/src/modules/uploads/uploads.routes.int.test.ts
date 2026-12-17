import { PayoutResponseSchema, UploadResponseSchema } from '@repo/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  authHeader,
  createAdmin,
  createTestApp,
  registerEmployer,
  registerSeeker,
  resetDatabase,
} from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

/** Builds a single-file multipart/form-data body accepted by Fastify multipart. */
function multipartFile(filename: string, contentType: string, body: Buffer) {
  const boundary = '----clickworker-test-boundary';
  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
  );
  const suffix = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([prefix, body, suffix]),
    contentHeaders: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

describe('uploads routes (integration)', () => {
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

  it('uploads a public image, streams it, then deletes the record and stored bytes', async () => {
    const employer = await registerEmployer(app, { email: 'upload-employer@test.local' });
    const { payload, contentHeaders } = multipartFile('logo.png', 'image/png', Buffer.from('png-bytes'));

    const uploaded = await app.inject({
      method: 'POST',
      url: '/v1/uploads?kind=IMAGE&visibility=PUBLIC',
      headers: { ...authHeader(employer.accessToken), ...contentHeaders },
      payload,
    });

    expect(uploaded.statusCode).toBe(201);
    const file = UploadResponseSchema.parse(uploaded.json()).file;
    expect(file).toMatchObject({
      name: 'logo.png',
      mimeType: 'image/png',
      size: 9,
      kind: 'IMAGE',
      visibility: 'PUBLIC',
    });

    const served = await app.inject({ method: 'GET', url: `/v1/files/${file.id}` });
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toContain('image/png');
    expect(served.headers['content-disposition']).toContain('logo.png');
    expect(served.body).toBe('png-bytes');

    const removed = await app.inject({
      method: 'DELETE',
      url: `/v1/uploads/${file.id}`,
      headers: authHeader(employer.accessToken),
    });
    expect(removed.statusCode).toBe(204);

    const afterDelete = await app.inject({ method: 'GET', url: `/v1/files/${file.id}` });
    expect(afterDelete.statusCode).toBe(404);
  });

  it('keeps private uploads locked to their owner and admins', async () => {
    const seeker = await registerSeeker(app, { email: 'upload-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'other-employer@test.local' });
    const { payload, contentHeaders } = multipartFile('cv.pdf', 'application/pdf', Buffer.from('%PDF-cv'));

    const uploaded = await app.inject({
      method: 'POST',
      url: '/v1/uploads',
      headers: { ...authHeader(seeker.accessToken), ...contentHeaders },
      payload,
    });
    expect(uploaded.statusCode).toBe(201);
    const file = UploadResponseSchema.parse(uploaded.json()).file;
    expect(file).toMatchObject({ kind: 'CV', visibility: 'PRIVATE' });

    const anonymous = await app.inject({ method: 'GET', url: `/v1/files/${file.id}` });
    expect(anonymous.statusCode).toBe(403);
    expect(anonymous.json()).toMatchObject({ error: { code: 'FILE_LOCKED' } });

    const otherUser = await app.inject({
      method: 'GET',
      url: `/v1/files/${file.id}`,
      headers: authHeader(employer.accessToken),
    });
    expect(otherUser.statusCode).toBe(403);

    const owner = await app.inject({
      method: 'GET',
      url: `/v1/files/${file.id}`,
      headers: authHeader(seeker.accessToken),
    });
    expect(owner.statusCode).toBe(200);
    expect(owner.body).toBe('%PDF-cv');
  });

  it('streams a payout receipt to its owner and locks it for everyone else', async () => {
    const seeker = await registerSeeker(app, { email: 'payout-seeker@test.local' });
    const otherSeeker = await registerSeeker(app, { email: 'other-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'payout-employer@test.local' });
    const admin = await createAdmin(app, { email: 'receipt-admin@test.local' });
    const { payload, contentHeaders } = multipartFile(
      'receipt.pdf',
      'application/pdf',
      Buffer.from('%PDF-receipt'),
    );

    const uploaded = await app.inject({
      method: 'POST',
      url: '/v1/uploads?kind=OTHER&visibility=PRIVATE',
      headers: { ...authHeader(admin.accessToken), ...contentHeaders },
      payload,
    });
    expect(uploaded.statusCode).toBe(201);
    const receipt = UploadResponseSchema.parse(uploaded.json()).file;

    const payout = await app.db.payoutRequest.create({
      data: {
        userId: seeker.userId,
        userName: seeker.user.name ?? 'Test Seeker',
        amountCents: 2500,
        resumeCount: 1,
        status: 'PAID',
        bankName: 'ABA',
        accountName: 'Test Seeker',
        accountNumber: '001234567',
        receiptFileId: receipt.id,
      },
      select: { id: true },
    });

    const payoutResponse = await app.inject({
      method: 'GET',
      url: `/v1/payouts/${payout.id}`,
      headers: authHeader(seeker.accessToken),
    });
    expect(payoutResponse.statusCode).toBe(200);
    const payoutBody = PayoutResponseSchema.parse(payoutResponse.json());
    expect(payoutBody.payout.receipt).toEqual({
      id: receipt.id,
      originalName: 'receipt.pdf',
      mimeType: 'application/pdf',
      size: 12,
    });

    const ownerDownload = await app.inject({
      method: 'GET',
      url: `/v1/files/${receipt.id}`,
      headers: authHeader(seeker.accessToken),
    });
    expect(ownerDownload.statusCode).toBe(200);
    expect(ownerDownload.headers['content-type']).toContain('application/pdf');
    expect(ownerDownload.body).toBe('%PDF-receipt');

    for (const headers of [{}, authHeader(otherSeeker.accessToken), authHeader(employer.accessToken)]) {
      const denied = await app.inject({
        method: 'GET',
        url: `/v1/files/${receipt.id}`,
        headers,
      });
      expect(denied.statusCode).toBe(403);
      expect(denied.json()).toMatchObject({ error: { code: 'FILE_LOCKED' } });
    }
  });

  it('rejects unsupported file types with the standard 400 error envelope', async () => {
    const employer = await registerEmployer(app, { email: 'bad-upload@test.local' });
    const { payload, contentHeaders } = multipartFile(
      'notes.exe',
      'application/x-msdownload',
      Buffer.from('MZ'),
    );

    const response = await app.inject({
      method: 'POST',
      url: '/v1/uploads',
      headers: { ...authHeader(employer.accessToken), ...contentHeaders },
      payload,
    });

    expect(response.statusCode).toBe(400);
    const body: unknown = response.json();
    expect(body).toMatchObject({
      error: {
        code: 'UNSUPPORTED_FILE_TYPE',
        message: expect.any(String),
        requestId: expect.any(String),
        details: { allowed: expect.any(Array) },
      },
    });
  });
});
