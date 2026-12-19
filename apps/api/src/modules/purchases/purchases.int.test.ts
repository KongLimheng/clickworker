import { calculateResumePrice } from '@repo/contracts';
import { type Job } from 'bullmq';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createExpirePaymentsJob } from '../../jobs/expire-payments.job.js';
import {
  authHeader,
  createAdmin,
  createTestApp,
  createTestConfig,
  registerEmployer,
  registerSeeker,
  resetDatabase,
} from '../../test/helpers/int-app.js';
import { fake } from '../../test/helpers/fakes.js';
import type { AppInstance } from '../../types/app-instance.js';
import type { AuditService } from '../audit/audit.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import { createPurchasesRepository } from './purchases.repository.js';
import { createPurchasesService } from './purchases.service.js';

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

function expirePaymentsJob(app: AppInstance) {
  const purchases = createPurchasesService({
    repo: createPurchasesRepository(app.db),
    users: fake<UsersService>({}),
    resumes: fake<ResumesService>({}),
    audit: fake<AuditService>({ record: vi.fn(async () => undefined) }),
    config: createTestConfig({ PAYMENTS_AUTO_VERIFY: 'false' }),
  });
  return createExpirePaymentsJob(purchases);
}

describe('payments lifecycle and resume price registry (integration)', () => {
  let app: AppInstance;

  beforeAll(async () => {
    app = await createTestApp({ PAYMENTS_AUTO_VERIFY: 'false' });
  });

  beforeEach(async () => {
    await resetDatabase(app.db);
  });

  afterAll(async () => {
    await app.close();
  });

  it('upserts the price registry on create/update/approve and serves it from quote', async () => {
    const seeker = await registerSeeker(app, { email: 'price-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'price-employer@test.local' });
    const admin = await createAdmin(app);

    const createPayload = {
      headline: 'Senior Engineer',
      category: 'Information Technology & Software',
      workType: 'FULL_TIME',
      location: 'Phnom Penh',
      yearsExperience: 5,
      skills: ['TypeScript', 'Node.js'],
      languages: ['Khmer', 'English'],
    };
    const created = await app.inject({
      method: 'POST',
      url: '/v1/resumes',
      headers: authHeader(seeker.accessToken),
      payload: createPayload,
    });
    expect(created.statusCode).toBe(201);
    const resumeId = created.json<{ resume: { id: string } }>().resume.id;

    const expectedInitial = Math.round(calculateResumePrice(createPayload).total * 100);
    const initialPrice = await app.db.resumePrice.findUnique({ where: { resumeId } });
    expect(initialPrice).toMatchObject({
      resumeId,
      ownerId: seeker.userId,
      priceCents: expectedInitial,
    });

    const updatedPayload = {
      headline: 'Director of Engineering',
      skills: ['TypeScript', 'Node.js', 'PostgreSQL', 'AWS'],
    };
    const updated = await app.inject({
      method: 'PATCH',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(seeker.accessToken),
      payload: updatedPayload,
    });
    expect(updated.statusCode).toBe(200);
    const expectedUpdated = Math.round(
      calculateResumePrice({ ...createPayload, ...updatedPayload }).total * 100,
    );
    const updatedPrice = await app.db.resumePrice.findUnique({ where: { resumeId } });
    expect(updatedPrice?.priceCents).toBe(expectedUpdated);

    const approved = await app.inject({
      method: 'POST',
      url: `/v1/admin/resumes/${resumeId}/approve`,
      headers: authHeader(admin.accessToken),
      payload: {},
    });
    expect(approved.statusCode).toBe(200);
    expect((await app.db.resumePrice.findUnique({ where: { resumeId } }))?.priceCents).toBe(expectedUpdated);

    // Quote reads the registered row even if it differs from the helper calculation.
    await app.db.resumePrice.update({ where: { resumeId }, data: { priceCents: 777 } });
    const quoteResponse = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}/quote`,
      headers: authHeader(employer.accessToken),
    });
    expect(quoteResponse.statusCode).toBe(200);
    expect(quoteResponse.json().quote).toMatchObject({ total: 7.77, priceCents: 777 });
    expect(quoteResponse.json().quote.breakdown.length).toBeGreaterThan(0);

    // A resume without a registry row falls back to the contract helper.
    const fallbackResumeId = await seedPublishedResume(app, seeker.userId);
    const fallbackQuote = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${fallbackResumeId}/quote`,
      headers: authHeader(employer.accessToken),
    });
    expect(fallbackQuote.statusCode).toBe(200);
    expect(fallbackQuote.json().quote).toMatchObject({
      priceCents: Math.round(
        calculateResumePrice({
          headline: 'Senior Engineer',
          category: 'Engineering & CAD',
          yearsExperience: 5,
          skills: ['AutoCAD', 'SolidWorks'],
          languages: ['Khmer', 'English'],
        }).total * 100,
      ),
    });
  });

  it('creates a Payment on KHQR, confirms it, and unlocks the resume', async () => {
    const seeker = await registerSeeker(app, { email: 'pay-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'pay-employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const khqr = await app.inject({
      method: 'POST',
      url: '/v1/purchases/khqr',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(khqr.statusCode).toBe(201);
    const khqrBody = khqr.json<{
      purchase: {
        id: string;
        status: string;
        paymentId: string;
        paymentStatus: string;
        paymentRef: string;
        amount: number;
      };
      payment: { reference: string; paymentId: string; status: string; expiresAt: string };
    }>();
    expect(khqrBody.purchase).toMatchObject({
      status: 'PENDING',
      paymentStatus: 'PENDING',
    });
    expect(khqrBody.payment).toMatchObject({
      paymentId: khqrBody.purchase.paymentId,
      reference: khqrBody.purchase.paymentRef,
      status: 'PENDING',
    });
    expect(new Date(khqrBody.payment.expiresAt).getTime()).toBeGreaterThan(Date.now());

    const storedPayment = await app.db.payment.findUniqueOrThrow({
      where: { id: khqrBody.purchase.paymentId },
    });
    expect(storedPayment).toMatchObject({
      ref: khqrBody.purchase.paymentRef,
      status: 'PENDING',
      employerId: employer.userId,
      resumeId,
      amountCents: Math.round(khqrBody.purchase.amount * 100),
    });
    expect(await app.db.resumePrice.findUnique({ where: { resumeId } })).not.toBeNull();
    expect(await app.db.purchase.findUniqueOrThrow({ where: { id: khqrBody.purchase.id } })).toMatchObject({
      paymentId: storedPayment.id,
    });

    const confirmed = await app.inject({
      method: 'POST',
      url: `/v1/purchases/${khqrBody.purchase.id}/confirm`,
      headers: authHeader(employer.accessToken),
      payload: { txnId: 'ABA-TXN-0001' },
    });
    expect(confirmed.statusCode).toBe(200);
    expect(confirmed.json().purchase).toMatchObject({
      status: 'PAID',
      paymentStatus: 'PAID',
      txnId: 'ABA-TXN-0001',
    });
    expect(await app.db.payment.findUniqueOrThrow({ where: { id: storedPayment.id } })).toMatchObject({
      status: 'PAID',
      txnId: 'ABA-TXN-0001',
    });

    const bookmark = await app.inject({
      method: 'POST',
      url: `/v1/resumes/${resumeId}/bookmark`,
      headers: authHeader(employer.accessToken),
    });
    expect(bookmark.statusCode).toBe(204);
  });

  it('rejects confirming an expired Payment, reissues a fresh one, then expires and closes it', async () => {
    const seeker = await registerSeeker(app, { email: 'exp-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'exp-employer@test.local' });
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const first = await app.inject({
      method: 'POST',
      url: '/v1/purchases/khqr',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(first.statusCode).toBe(201);
    const firstBody = first.json<{
      purchase: { id: string; paymentId: string; paymentRef: string };
    }>();
    await app.db.payment.update({
      where: { id: firstBody.purchase.paymentId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    const lateConfirm = await app.inject({
      method: 'POST',
      url: `/v1/purchases/${firstBody.purchase.id}/confirm`,
      headers: authHeader(employer.accessToken),
      payload: { txnId: 'ABA-LATE-0001' },
    });
    expect(lateConfirm.statusCode).toBe(409);
    expect(lateConfirm.json()).toMatchObject({ error: { code: 'PAYMENT_EXPIRED' } });
    expect(
      await app.db.payment.findUniqueOrThrow({ where: { id: firstBody.purchase.paymentId } }),
    ).toMatchObject({ status: 'EXPIRED' });

    const second = await app.inject({
      method: 'POST',
      url: '/v1/purchases/khqr',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    expect(second.statusCode).toBe(201);
    const secondBody = second.json<{
      purchase: { id: string; paymentId: string; paymentRef: string; status: string };
      payment: { status: string };
    }>();
    expect(secondBody.purchase.id).toBe(firstBody.purchase.id);
    expect(secondBody.purchase.paymentId).not.toBe(firstBody.purchase.paymentId);
    expect(secondBody.purchase.paymentRef).not.toBe(firstBody.purchase.paymentRef);
    expect(secondBody.payment.status).toBe('PENDING');
    expect(await app.db.payment.count()).toBe(2);

    await app.db.payment.update({
      where: { id: secondBody.purchase.paymentId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    const job = expirePaymentsJob(app);
    const firstRun = await job(fake<Job>({ data: {} }));
    expect(firstRun).toEqual({ expiredPayments: 1, closedPurchases: 1 });
    expect(
      await app.db.payment.findUniqueOrThrow({ where: { id: secondBody.purchase.paymentId } }),
    ).toMatchObject({ status: 'EXPIRED' });
    expect(await app.db.purchase.findUnique({ where: { id: secondBody.purchase.id } })).toBeNull();

    const secondRun = await job(fake<Job>({ data: {} }));
    expect(secondRun).toEqual({ expiredPayments: 0, closedPurchases: 0 });
  });

  it('cancel expires the Payment and refund marks it REFUNDED', async () => {
    const seeker = await registerSeeker(app, { email: 'refund-seeker@test.local' });
    const employer = await registerEmployer(app, { email: 'refund-employer@test.local' });
    const admin = await createAdmin(app);
    const resumeId = await seedPublishedResume(app, seeker.userId);

    const cancelCreate = await app.inject({
      method: 'POST',
      url: '/v1/purchases/khqr',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    const cancelBody = cancelCreate.json<{ purchase: { id: string; paymentId: string } }>();
    const cancelled = await app.inject({
      method: 'DELETE',
      url: `/v1/purchases/${cancelBody.purchase.id}`,
      headers: authHeader(employer.accessToken),
    });
    expect(cancelled.statusCode).toBe(204);
    expect(
      await app.db.payment.findUniqueOrThrow({ where: { id: cancelBody.purchase.paymentId } }),
    ).toMatchObject({ status: 'EXPIRED' });
    expect(await app.db.purchase.findUnique({ where: { id: cancelBody.purchase.id } })).toBeNull();

    const refundCreate = await app.inject({
      method: 'POST',
      url: '/v1/purchases/khqr',
      headers: authHeader(employer.accessToken),
      payload: { resumeId },
    });
    const refundBody = refundCreate.json<{ purchase: { id: string; paymentId: string } }>();
    const confirmed = await app.inject({
      method: 'POST',
      url: `/v1/purchases/${refundBody.purchase.id}/confirm`,
      headers: authHeader(employer.accessToken),
      payload: { txnId: 'ABA-REFUND-0001' },
    });
    expect(confirmed.statusCode).toBe(200);

    const refunded = await app.inject({
      method: 'POST',
      url: `/v1/admin/purchases/${refundBody.purchase.id}/refund`,
      headers: authHeader(admin.accessToken),
      payload: { reason: 'Customer requested refund' },
    });
    expect(refunded.statusCode).toBe(200);
    expect(refunded.json().purchase).toMatchObject({
      status: 'REFUNDED',
      paymentStatus: 'REFUNDED',
    });
    expect(
      await app.db.payment.findUniqueOrThrow({ where: { id: refundBody.purchase.paymentId } }),
    ).toMatchObject({ status: 'REFUNDED' });
  });
});
