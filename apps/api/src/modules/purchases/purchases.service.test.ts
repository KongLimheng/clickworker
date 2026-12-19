import type { Prisma } from '@repo/db';
import { describe, expect, it, vi } from 'vitest';

import { auditContext, fake, testConfig } from '../../test/helpers/fakes.js';
import type { AuditService } from '../audit/audit.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import { createPurchasesService, splitUnlockAmount } from './purchases.service.js';
import type { PurchaseRecord, PurchasesRepository } from './purchases.repository.js';

type Tx = Prisma.TransactionClient;
type ResumeRecord = Awaited<ReturnType<ResumesService['getRecord']>>;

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
  const findById = vi.fn<PurchasesRepository['findById']>(async () => purchaseRecord());
  const findByIdempotencyKey = vi.fn<PurchasesRepository['findByIdempotencyKey']>(async () => null);
  const findActive = vi.fn<PurchasesRepository['findActive']>(async () => null);
  const findPending = vi.fn<PurchasesRepository['findPending']>(async () => null);
  const findByActiveKey = vi.fn<PurchasesRepository['findByActiveKey']>(async () => null);
  const countFree = vi.fn<PurchasesRepository['countFree']>(async () => 0);
  const countFreeInTx = vi.fn<PurchasesRepository['countFreeInTx']>(async () => 0);
  const create = vi.fn<PurchasesRepository['create']>(async (data) =>
    purchaseRecord({
      status: data.status,
      free: data.free ?? false,
      amountCents: data.amountCents,
      listPriceCents: data.listPriceCents,
      ownerShareCents: data.ownerShareCents,
      platformShareCents: data.platformShareCents,
      activeKey: data.activeKey ?? null,
      paymentRef: data.paymentRef ?? null,
      idempotencyKey: data.idempotencyKey ?? null,
    }),
  );
  const update = vi.fn<PurchasesRepository['update']>(async (_id, data) =>
    purchaseRecord({
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      activeKey: typeof data.activeKey === 'string' ? data.activeKey : null,
      verifiedAt: new Date('2026-01-02T00:00:00.000Z'),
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

  it('creates a pending KHQR purchase with a pending active key when auto-verify is off', async () => {
    const { service, create, update, auditRecord } = setup({ PAYMENTS_AUTO_VERIFY: 'false' });

    const result = await service.createKhqr('employer-1', 'resume-1', undefined, context);

    expect(result.purchase.status).toBe('PENDING');
    expect(result.payment.reference).toBe(result.purchase.paymentRef);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        employerId: 'employer-1',
        resumeId: 'resume-1',
        ownerId: 'seeker-1',
        status: 'PENDING',
        activeKey: 'pending:employer-1:resume-1',
        ownerShareCents: Math.round(result.purchase.amount * 100 * 0.7),
      }),
    );
    expect(update).not.toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(expect.objectContaining({ action: 'PURCHASE_CREATED' }));
  });

  it('auto-verifies and activates a KHQR purchase in development mode', async () => {
    const pending = purchaseRecord();
    const paid = purchaseRecord({ status: 'PAID', activeKey: null, verifiedAt: new Date() });
    const { service, findById, update, auditRecord } = setup({ PAYMENTS_AUTO_VERIFY: 'true' });
    findById.mockResolvedValue(pending);
    update.mockResolvedValue(paid);

    const result = await service.createKhqr('employer-1', 'resume-1', undefined, context);

    expect(result.purchase.status).toBe('PAID');
    expect(result.message).toContain('auto-verified');
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ status: 'PAID', activeKey: null }),
    );
    expect(auditRecord).toHaveBeenCalledWith(expect.objectContaining({ action: 'RESUME_UNLOCKED_PAID' }));
  });

  it('replays a KHQR request with the same idempotency key for the same employer', async () => {
    const { service, findByIdempotencyKey, create } = setup();
    const existing = purchaseRecord({ id: 'replayed', idempotencyKey: 'key-1' });
    findByIdempotencyKey.mockResolvedValueOnce(existing);

    const result = await service.createKhqr('employer-1', 'resume-1', 'key-1', context);

    expect(result.purchase.id).toBe('replayed');
    expect(create).not.toHaveBeenCalled();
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

  it('creates a free unlock when an allowance is available', async () => {
    const { service, create, transactionCalls, auditRecord } = setup();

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

  it('refunds a purchase once and rejects a second refund', async () => {
    const { service, findById, update } = setup();
    update.mockResolvedValueOnce(purchaseRecord({ status: 'REFUNDED', activeKey: null }));

    const refunded = await service.adminRefund('purchase-1', 'duplicate');
    expect(refunded.status).toBe('REFUNDED');
    expect(update).toHaveBeenCalledWith(
      'purchase-1',
      expect.objectContaining({ status: 'REFUNDED', activeKey: null }),
    );

    findById.mockResolvedValueOnce(purchaseRecord({ status: 'REFUNDED' }));
    await expect(service.adminRefund('purchase-1', 'again')).rejects.toMatchObject({
      code: 'ALREADY_REFUNDED',
      statusCode: 409,
    });
  });
});
