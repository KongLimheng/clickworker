import { calculateResumePrice } from '@repo/contracts';
import type { Payment, PaymentStatus, Prisma, ResumePrice } from '@repo/db';
import { describe, expect, it, vi } from 'vitest';

import { auditContext, fake, testConfig } from '../../test/helpers/fakes.js';
import type { AuditService } from '../audit/audit.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import { createPurchasesService, splitUnlockAmount } from './purchases.service.js';
import type { PurchaseRecord, PurchasesRepository } from './purchases.repository.js';

type Tx = Prisma.TransactionClient;
type ResumeRecord = Awaited<ReturnType<ResumesService['getRecord']>>;

const FUTURE = new Date('2030-01-01T00:00:00.000Z');
const PAST = new Date('2020-01-01T00:00:00.000Z');
const PRICE_CENTS = Math.round(
  calculateResumePrice({
    headline: 'Senior Engineer',
    category: 'Engineering & CAD',
    yearsExperience: 5,
    skills: ['AutoCAD', 'SolidWorks'],
    languages: ['Khmer', 'English'],
  }).total * 100,
);

function paymentRecord(overrides: Partial<Payment> = {}): Payment {
  return {
    ...fake<Payment>({
      id: 'payment-1',
      ref: 'CW-RESUME-EMPL',
      employerId: 'employer-1',
      resumeId: 'resume-1',
      amountCents: 1200,
      status: 'PENDING' satisfies PaymentStatus,
      txnId: null,
      expiresAt: FUTURE,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    }),
    ...overrides,
  };
}

function purchaseRecord(overrides: Partial<PurchaseRecord> = {}): PurchaseRecord {
  return {
    ...fake<PurchaseRecord>({
      id: 'purchase-1',
      resumeId: 'resume-1',
      employerId: 'employer-1',
      ownerId: 'seeker-1',
      amountCents: 1200,
      listPriceCents: 1200,
      ownerShareCents: 840,
      platformShareCents: 360,
      status: 'PENDING',
      free: false,
      paymentId: null,
      paymentRef: 'CW-RESUME-EMPL',
      txnId: null,
      activeKey: 'pending:employer-1:resume-1',
      idempotencyKey: null,
      verifiedAt: null,
      refundedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      resume: { headline: 'Senior Engineer' },
      employer: { companyName: 'Acme' },
      payment: null,
    }),
    ...overrides,
  };
}

function resumeRecord(overrides: Partial<ResumeRecord> = {}): ResumeRecord {
  return {
    ...fake<ResumeRecord>({
      id: 'resume-1',
      ownerId: 'seeker-1',
      published: true,
      approval: 'APPROVED',
      status: 'AVAILABLE',
      headline: 'Senior Engineer',
      category: 'Engineering & CAD',
      yearsExperience: 5,
      skills: ['AutoCAD', 'SolidWorks'],
      languages: ['Khmer', 'English'],
    }),
    ...overrides,
  };
}

function setup(configOverrides: Record<string, string> = {}) {
  const tx = fake<Tx>({});
  const storedPayments = new Map<string, Payment>();
  const findById = vi.fn<PurchasesRepository['findById']>(async () => purchaseRecord());
  const findByIdempotencyKey = vi.fn<PurchasesRepository['findByIdempotencyKey']>(async () => null);
  const findActive = vi.fn<PurchasesRepository['findActive']>(async () => null);
  const findPending = vi.fn<PurchasesRepository['findPending']>(async () => null);
  const findByActiveKey = vi.fn<PurchasesRepository['findByActiveKey']>(async () => null);
  const countFree = vi.fn<PurchasesRepository['countFree']>(async () => 0);
  const countFreeInTx = vi.fn<PurchasesRepository['countFreeInTx']>(async () => 0);
  const findPaymentByRef = vi.fn<PurchasesRepository['findPaymentByRef']>(async () => null);
  const findPaymentByTxnId = vi.fn<PurchasesRepository['findPaymentByTxnId']>(async () => null);
  const createPayment = vi.fn<PurchasesRepository['createPayment']>(async (data) => {
    const payment = paymentRecord({
      id: `payment-${storedPayments.size + 1}`,
      ref: data.ref,
      employerId: data.employerId,
      resumeId: data.resumeId,
      amountCents: data.amountCents,
      status: data.status ?? 'PENDING',
      txnId: data.txnId ?? null,
      expiresAt: data.expiresAt instanceof Date ? data.expiresAt : new Date(data.expiresAt),
    });
    storedPayments.set(payment.id, payment);
    return payment;
  });
  const updatePayment = vi.fn<PurchasesRepository['updatePayment']>(async (id, data) => {
    const current = storedPayments.get(id) ?? paymentRecord({ id });
    const updated = paymentRecord({
      ...current,
      status: typeof data.status === 'string' ? data.status : current.status,
      ...(typeof data.txnId === 'string' ? { txnId: data.txnId } : {}),
    });
    storedPayments.set(id, updated);
    return updated;
  });
  const deletePayment = vi.fn<PurchasesRepository['deletePayment']>(async () => undefined);
  const findResumePrice = vi.fn<PurchasesRepository['findResumePrice']>(async () => null);
  const upsertResumePrice = vi.fn<PurchasesRepository['upsertResumePrice']>(async (data) => ({
    resumeId: data.resumeId,
    ownerId: data.ownerId,
    priceCents: data.priceCents,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  }));
  const findExpiredPendingPayments = vi.fn<PurchasesRepository['findExpiredPendingPayments']>(async () => []);
  const markPaymentsExpired = vi.fn<PurchasesRepository['markPaymentsExpired']>(async (ids) => ids.length);
  const closePendingPurchasesForPayments = vi.fn<PurchasesRepository['closePendingPurchasesForPayments']>(
    async (ids) => ids.length,
  );
  const create = vi.fn<PurchasesRepository['create']>(async (data) => {
    const paymentId = typeof data.paymentId === 'string' ? data.paymentId : null;
    return purchaseRecord({
      status: data.status,
      free: data.free ?? false,
      amountCents: data.amountCents,
      listPriceCents: data.listPriceCents,
      ownerShareCents: data.ownerShareCents,
      platformShareCents: data.platformShareCents,
      activeKey: data.activeKey ?? null,
      paymentId,
      payment: paymentId ? (storedPayments.get(paymentId) ?? null) : null,
      paymentRef: data.paymentRef ?? null,
      idempotencyKey: data.idempotencyKey ?? null,
    });
  });
  const update = vi.fn<PurchasesRepository['update']>(async (_id, data) =>
    purchaseRecord({
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      activeKey: typeof data.activeKey === 'string' ? data.activeKey : null,
      verifiedAt: new Date('2026-01-02T00:00:00.000Z'),
      ...(typeof data.paymentId === 'string'
        ? {
            paymentId: data.paymentId,
            payment: storedPayments.get(data.paymentId) ?? null,
          }
        : {}),
    }),
  );
  const remove = vi.fn<PurchasesRepository['delete']>(async () => undefined);
  let transactionCalls = 0;
  const transaction: PurchasesRepository['transaction'] = async (fn) => {
    transactionCalls += 1;
    return fn(tx);
  };
  const repo = fake<PurchasesRepository>({
    findById,
    findByIdempotencyKey,
    findActive,
    findPending,
    findByActiveKey,
    countFree,
    countFreeInTx,
    findPaymentByRef,
    findPaymentByTxnId,
    createPayment,
    updatePayment,
    deletePayment,
    findResumePrice,
    upsertResumePrice,
    findExpiredPendingPayments,
    markPaymentsExpired,
    closePendingPurchasesForPayments,
    create,
    update,
    delete: remove,
    transaction,
  });

  const resumes = fake<ResumesService>({
    getRecord: vi.fn<ResumesService['getRecord']>(async () => resumeRecord()),
  });
  const users = fake<UsersService>({
    getFreeResumeAllowance: vi.fn(async () => 5),
  });
  const auditRecord = vi.fn(async () => undefined);
  const audit = fake<AuditService>({ record: auditRecord });
  const config = testConfig(configOverrides);

  const service = createPurchasesService({ repo, users, resumes, audit, config });
  return {
    service,
    repo,
    findById,
    findByIdempotencyKey,
    findActive,
    findByActiveKey,
    countFreeInTx,
    create,
    update,
    remove,
    createPayment,
    updatePayment,
    findPaymentByRef,
    findPaymentByTxnId,
    findResumePrice,
    upsertResumePrice,
    findExpiredPendingPayments,
    markPaymentsExpired,
    closePendingPurchasesForPayments,
    transactionCalls: () => transactionCalls,
    auditRecord,
  };
}

const context = auditContext();

describe('purchases service', () => {
  it('splits unlock revenue using the configured owner share', () => {
    expect(splitUnlockAmount(1000, 70)).toEqual({ ownerShareCents: 700, platformShareCents: 300 });
    expect(splitUnlockAmount(999, 70)).toEqual({ ownerShareCents: 699, platformShareCents: 300 });
  });

  it('creates a pending KHQR purchase and PENDING payment when auto-verify is off', async () => {
    const { service, create, createPayment, update, auditRecord } = setup({
      PAYMENTS_AUTO_VERIFY: 'false',
      PAYMENT_EXPIRY_HOURS: '24',
    });

    const result = await service.createKhqr('employer-1', 'resume-1', undefined, context);

    expect(result.purchase.status).toBe('PENDING');
    expect(result.purchase.paymentId).toBe('payment-1');
    expect(result.purchase.paymentStatus).toBe('PENDING');
    expect(result.payment.reference).toBe(result.purchase.paymentRef);
    expect(result.payment.paymentId).toBe('payment-1');
    expect(result.payment.status).toBe('PENDING');
    expect(result.payment.expiresAt).not.toBeNull();
    expect(createPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        ref: expect.stringContaining('CW-'),
        employerId: 'employer-1',
        resumeId: 'resume-1',
        status: 'PENDING',
      }),
      expect.anything(),
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        employerId: 'employer-1',
        resumeId: 'resume-1',
        ownerId: 'seeker-1',
        status: 'PENDING',
        activeKey: 'pending:employer-1:resume-1',
        paymentId: 'payment-1',
        ownerShareCents: Math.round(result.purchase.amount * 100 * 0.7),
      }),
      expect.anything(),
    );
    expect(update).not.toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(expect.objectContaining({ action: 'PURCHASE_CREATED' }));
  });

  it('auto-verifies and activates a KHQR purchase in development mode', async () => {
    const pending = purchaseRecord({ paymentId: 'payment-1', payment: paymentRecord({ status: 'PENDING' }) });
    const paid = purchaseRecord({
      status: 'PAID',
      activeKey: null,
      paymentId: 'payment-1',
      payment: paymentRecord({ status: 'PAID', txnId: 'DEV-1' }),
      verifiedAt: new Date(),
    });
    const { service, findById, update, updatePayment, auditRecord } = setup({
      PAYMENTS_AUTO_VERIFY: 'true',
    });
    findById.mockResolvedValue(pending);
    update.mockResolvedValue(paid);

    const result = await service.createKhqr('employer-1', 'resume-1', undefined, context);

    expect(result.purchase.status).toBe('PAID');
    expect(result.message).toContain('auto-verified');
    expect(updatePayment).toHaveBeenCalledWith(
      'payment-1',
      expect.objectContaining({ status: 'PAID' }),
      expect.anything(),
    );
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ status: 'PAID', activeKey: null }),
      expect.anything(),
    );
    expect(auditRecord).toHaveBeenCalledWith(expect.objectContaining({ action: 'RESUME_UNLOCKED_PAID' }));
  });

  it('replays a KHQR request with the same idempotency key for the same employer', async () => {
    const { service, findByIdempotencyKey, create, createPayment } = setup();
    const existing = purchaseRecord({ id: 'replayed', idempotencyKey: 'key-1' });
    findByIdempotencyKey.mockResolvedValueOnce(existing);

    const result = await service.createKhqr('employer-1', 'resume-1', 'key-1', context);

    expect(result.purchase.id).toBe('replayed');
    expect(create).not.toHaveBeenCalled();
    expect(createPayment).not.toHaveBeenCalled();
  });

  it('rejects an idempotency key already used for another resume', async () => {
    const { service, findByIdempotencyKey } = setup();
    findByIdempotencyKey.mockResolvedValueOnce(
      purchaseRecord({ id: 'existing', resumeId: 'other-resume', idempotencyKey: 'key-1' }),
    );

    await expect(service.createKhqr('employer-1', 'resume-1', 'key-1', context)).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_CONFLICT',
      statusCode: 409,
    });
  });

  it('rejects unlocking a resume that is already unlocked', async () => {
    const { service, findActive, create } = setup();
    findActive.mockResolvedValueOnce({ id: 'purchase-1' });

    await expect(service.createKhqr('employer-1', 'resume-1', undefined, context)).rejects.toMatchObject({
      code: 'ALREADY_UNLOCKED',
      statusCode: 409,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('reissues a fresh Payment for a pending purchase whose Payment is expired', async () => {
    const expiredPayment = paymentRecord({ id: 'payment-old', status: 'EXPIRED', expiresAt: PAST });
    const pending = purchaseRecord({
      amountCents: PRICE_CENTS,
      paymentId: 'payment-old',
      payment: expiredPayment,
    });
    const { service, findByActiveKey, findById, createPayment, updatePayment, update } = setup({
      PAYMENTS_AUTO_VERIFY: 'false',
    });
    findByActiveKey.mockResolvedValueOnce(pending);
    findById.mockResolvedValueOnce(pending);
    update.mockResolvedValueOnce(
      purchaseRecord({
        amountCents: PRICE_CENTS,
        paymentId: 'payment-1',
        payment: paymentRecord({ id: 'payment-1', amountCents: PRICE_CENTS }),
      }),
    );

    const result = await service.createKhqr('employer-1', 'resume-1', undefined, context);

    expect(createPayment).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING', amountCents: PRICE_CENTS }),
      expect.anything(),
    );
    expect(updatePayment).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ paymentId: 'payment-1' }),
      expect.anything(),
    );
    expect(result.payment.paymentId).toBe('payment-1');
  });

  it('reuses an active Payment for an existing pending purchase', async () => {
    const activePayment = paymentRecord({
      id: 'payment-active',
      status: 'PENDING',
      amountCents: PRICE_CENTS,
      expiresAt: FUTURE,
    });
    const pending = purchaseRecord({
      amountCents: PRICE_CENTS,
      paymentId: 'payment-active',
      payment: activePayment,
    });
    const { service, findByActiveKey, findById, createPayment, update } = setup({
      PAYMENTS_AUTO_VERIFY: 'false',
    });
    findByActiveKey.mockResolvedValueOnce(pending);
    findById.mockResolvedValueOnce(pending);
    update.mockResolvedValueOnce(pending);

    const result = await service.createKhqr('employer-1', 'resume-1', undefined, context);

    expect(createPayment).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ paymentRef: activePayment.ref }),
      expect.anything(),
    );
    expect(result.payment.paymentId).toBe('payment-active');
  });

  it('creates a free unlock when an allowance is available without a Payment', async () => {
    const { service, create, createPayment, transactionCalls, auditRecord } = setup();

    const result = await service.createFree('employer-1', 'resume-1', undefined, context);

    expect(transactionCalls()).toBe(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'FREE',
        free: true,
        amountCents: 0,
        activeKey: 'free:employer-1:resume-1',
      }),
      expect.anything(),
    );
    expect(createPayment).not.toHaveBeenCalled();
    expect(result.purchase.status).toBe('FREE');
    expect(auditRecord).toHaveBeenCalledWith(expect.objectContaining({ action: 'RESUME_UNLOCKED_FREE' }));
  });

  it('refuses a free unlock once the employer has used every allowance', async () => {
    const { service, countFreeInTx, create } = setup();
    countFreeInTx.mockResolvedValueOnce(5);

    await expect(service.createFree('employer-1', 'resume-1', undefined, context)).rejects.toMatchObject({
      code: 'NO_FREE_UNLOCKS',
      statusCode: 400,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('confirming marks the linked Payment PAID with the transaction id', async () => {
    const pendingPayment = paymentRecord({ id: 'payment-1', status: 'PENDING', expiresAt: FUTURE });
    const pending = purchaseRecord({ paymentId: 'payment-1', payment: pendingPayment });
    const paid = purchaseRecord({
      status: 'PAID',
      activeKey: null,
      paymentId: 'payment-1',
      payment: paymentRecord({ id: 'payment-1', status: 'PAID', txnId: 'TXN-1234' }),
    });
    const { service, findById, updatePayment, update, findPaymentByTxnId } = setup();
    findById.mockResolvedValue(pending);
    update.mockResolvedValueOnce(paid);

    const result = await service.confirm('employer-1', 'purchase-1', 'TXN-1234', context);

    expect(findPaymentByTxnId).toHaveBeenCalledWith('TXN-1234');
    expect(updatePayment).toHaveBeenCalledWith(
      'payment-1',
      { status: 'PAID', txnId: 'TXN-1234' },
      expect.anything(),
    );
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ status: 'PAID', activeKey: null, txnId: 'TXN-1234' }),
      expect.anything(),
    );
    expect(result.status).toBe('PAID');
  });

  it('returns PAYMENT_EXPIRED and expires a stale PENDING payment on confirm', async () => {
    const expiredPayment = paymentRecord({ id: 'payment-1', status: 'PENDING', expiresAt: PAST });
    const pending = purchaseRecord({ paymentId: 'payment-1', payment: expiredPayment });
    const { service, findById, updatePayment, update } = setup();
    findById.mockResolvedValue(pending);

    await expect(service.confirm('employer-1', 'purchase-1', 'TXN-1234', context)).rejects.toMatchObject({
      code: 'PAYMENT_EXPIRED',
      statusCode: 409,
    });
    expect(updatePayment).toHaveBeenCalledWith('payment-1', { status: 'EXPIRED' });
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects confirming with a transaction id already used by another payment', async () => {
    const pendingPayment = paymentRecord({ id: 'payment-1', status: 'PENDING', expiresAt: FUTURE });
    const pending = purchaseRecord({ paymentId: 'payment-1', payment: pendingPayment });
    const { service, findById, findPaymentByTxnId, updatePayment } = setup();
    findById.mockResolvedValue(pending);
    findPaymentByTxnId.mockResolvedValueOnce(paymentRecord({ id: 'payment-other', txnId: 'TXN-1234' }));

    await expect(service.confirm('employer-1', 'purchase-1', 'TXN-1234', context)).rejects.toMatchObject({
      code: 'TXN_ID_IN_USE',
      statusCode: 409,
    });
    expect(updatePayment).not.toHaveBeenCalled();
  });

  it('only lets the purchaser confirm or cancel their pending purchase', async () => {
    const { service, findById, update, remove } = setup();
    findById.mockResolvedValueOnce(purchaseRecord({ employerId: 'someone-else' }));

    await expect(service.confirm('employer-1', 'purchase-1', 'TXN-1234', context)).rejects.toMatchObject({
      code: 'PURCHASE_FORBIDDEN',
      statusCode: 403,
    });
    expect(update).not.toHaveBeenCalled();

    findById.mockResolvedValueOnce(purchaseRecord({ status: 'PAID' }));
    await expect(service.cancel('employer-1', 'purchase-1', context)).rejects.toMatchObject({
      code: 'PURCHASE_NOT_PENDING',
      statusCode: 400,
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('cancelling expires the pending Payment and deletes the purchase', async () => {
    const pendingPayment = paymentRecord({ id: 'payment-1', status: 'PENDING' });
    const pending = purchaseRecord({ paymentId: 'payment-1', payment: pendingPayment });
    const { service, findById, updatePayment, remove } = setup();
    findById.mockResolvedValueOnce(pending);

    await service.cancel('employer-1', 'purchase-1', context);

    expect(updatePayment).toHaveBeenCalledWith('payment-1', { status: 'EXPIRED' }, expect.anything());
    expect(remove).toHaveBeenCalledWith('purchase-1', expect.anything());
  });

  it('refunds a purchase and its Payment once and rejects a second refund', async () => {
    const paidPayment = paymentRecord({ id: 'payment-1', status: 'PAID' });
    const paid = purchaseRecord({ status: 'PAID', paymentId: 'payment-1', payment: paidPayment });
    const refunded = purchaseRecord({
      status: 'REFUNDED',
      activeKey: null,
      paymentId: 'payment-1',
      payment: paymentRecord({ id: 'payment-1', status: 'REFUNDED' }),
    });
    const { service, findById, update, updatePayment } = setup();
    findById.mockResolvedValueOnce(paid);
    update.mockResolvedValueOnce(refunded);

    const result = await service.adminRefund('purchase-1', 'duplicate');
    expect(result.status).toBe('REFUNDED');
    expect(updatePayment).toHaveBeenCalledWith('payment-1', { status: 'REFUNDED' }, expect.anything());
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ status: 'REFUNDED', activeKey: null }),
      expect.anything(),
    );

    findById.mockResolvedValueOnce(purchaseRecord({ status: 'REFUNDED' }));
    await expect(service.adminRefund('purchase-1', 'again')).rejects.toMatchObject({
      code: 'ALREADY_REFUNDED',
      statusCode: 409,
    });
  });

  it('expires overdue pending Payments and closes their pending purchases', async () => {
    const { service, findExpiredPendingPayments, markPaymentsExpired, closePendingPurchasesForPayments } =
      setup();
    findExpiredPendingPayments.mockResolvedValueOnce([
      paymentRecord({ id: 'payment-1', status: 'PENDING', expiresAt: PAST }),
      paymentRecord({ id: 'payment-2', status: 'PENDING', expiresAt: PAST }),
    ]);
    markPaymentsExpired.mockResolvedValueOnce(2);
    closePendingPurchasesForPayments.mockResolvedValueOnce(1);

    const now = new Date('2026-12-19T00:00:00.000Z');
    const result = await service.expirePendingPayments(now);

    expect(findExpiredPendingPayments).toHaveBeenCalledWith(now, expect.anything());
    expect(markPaymentsExpired).toHaveBeenCalledWith(['payment-1', 'payment-2'], expect.anything());
    expect(closePendingPurchasesForPayments).toHaveBeenCalledWith(
      ['payment-1', 'payment-2'],
      expect.anything(),
    );
    expect(result).toEqual({ expiredPayments: 2, closedPurchases: 1 });
  });

  it('uses the registered resume price when present and the contract helper otherwise', async () => {
    const { service, findResumePrice, upsertResumePrice } = setup();
    const priceRow: ResumePrice = {
      resumeId: 'resume-1',
      ownerId: 'seeker-1',
      priceCents: 1234,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };
    findResumePrice.mockResolvedValue(priceRow);

    const quote = await service.quote('resume-1', 'employer-1');
    expect(quote.priceCents).toBe(1234);
    expect(quote.total).toBe(12.34);
    expect(upsertResumePrice).not.toHaveBeenCalled();

    await service.registerResumePrice(resumeRecord());
    expect(upsertResumePrice).toHaveBeenCalledWith(
      expect.objectContaining({ resumeId: 'resume-1', ownerId: 'seeker-1' }),
    );
    expect(upsertResumePrice.mock.calls[0]?.[0].priceCents).toBeGreaterThan(0);
  });
});
