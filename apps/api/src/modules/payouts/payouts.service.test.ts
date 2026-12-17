import type { Prisma } from '@repo/db';
import { describe, expect, it, vi } from 'vitest';

import type { Actor } from '../../shared/types.js';
import { auditContext, fake, testConfig } from '../../test/helpers/fakes.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import type { UsersService } from '../users/users.service.js';
import { createPayoutsService } from './payouts.service.js';
import type { PayoutsRepository } from './payouts.repository.js';

type PayoutRequest = NonNullable<Awaited<ReturnType<PayoutsRepository['findById']>>>;
type Tx = Prisma.TransactionClient;
type UserRecord = Awaited<ReturnType<UsersService['getById']>>;

const seeker: Actor = { id: 'seeker-1', role: 'SEEKER' };

function payoutRecord(overrides: Partial<PayoutRequest> = {}): PayoutRequest {
  return {
    ...fake<PayoutRequest>({
      id: 'payout-1',
      userId: 'seeker-1',
      userName: 'Sokha Chan',
      amountCents: 2500,
      resumeCount: 1,
      status: 'PENDING',
      bankName: 'ABA',
      accountName: 'Sokha Chan',
      accountNumber: '001234567',
      hasKhqr: false,
      khqrUrl: null,
      rejectionReason: null,
      activeKey: 'pending:seeker-1',
      idempotencyKey: null,
      processedById: null,
      processedAt: null,
      receiptFileId: null,
      receipt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    }),
    ...overrides,
  };
}

function seekerRecord(overrides: Partial<UserRecord> = {}): UserRecord {
  return {
    ...fake<UserRecord>({
      id: 'seeker-1',
      role: 'SEEKER',
      status: 'ACTIVE',
      email: 'sokha@test.local',
      phone: null,
      name: 'Sokha Chan',
      bankName: 'ABA',
      bankAccountName: 'Sokha Chan',
      bankAccountNumber: '001234567',
      bankKhqrUrl: null,
    }),
    ...overrides,
  };
}

function setup(options: { availableCents?: number; configOverrides?: Record<string, string> } = {}) {
  const tx = fake<Tx>({});
  const findById = vi.fn<PayoutsRepository['findById']>(async () => payoutRecord());
  const findByIdempotencyKey = vi.fn<PayoutsRepository['findByIdempotencyKey']>(async () => null);
  const findPendingForUser = vi.fn<PayoutsRepository['findPendingForUser']>(async () => null);
  const findByReceiptFileId = vi.fn<PayoutsRepository['findByReceiptFileId']>(async () => null);
  const create = vi.fn<PayoutsRepository['create']>(async (data) =>
    payoutRecord({
      userId: data.userId,
      userName: data.userName,
      amountCents: data.amountCents,
      resumeCount: data.resumeCount,
      status: data.status,
      activeKey: data.activeKey ?? null,
      bankName: data.bankName ?? null,
      accountName: data.accountName ?? null,
      accountNumber: data.accountNumber ?? null,
      hasKhqr: data.hasKhqr ?? false,
      idempotencyKey: data.idempotencyKey ?? null,
    }),
  );
  const update = vi.fn<PayoutsRepository['update']>(async (_id, data) =>
    payoutRecord({
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      activeKey: typeof data.activeKey === 'string' ? data.activeKey : null,
      rejectionReason: typeof data.rejectionReason === 'string' ? data.rejectionReason : null,
      processedAt: new Date('2026-01-03T00:00:00.000Z'),
    }),
  );
  const remove = vi.fn<PayoutsRepository['delete']>(async () => undefined);
  const listRecentByUser = vi.fn<PayoutsRepository['listRecentByUser']>(async () => []);
  const sumCommittedCents = vi.fn<PayoutsRepository['sumCommittedCents']>(async () => 0);
  let transactionCalls = 0;
  const transaction: PayoutsRepository['transaction'] = async (fn) => {
    transactionCalls += 1;
    return fn(tx);
  };
  const repo = fake<PayoutsRepository>({
    findById,
    findByIdempotencyKey,
    findPendingForUser,
    findByReceiptFileId,
    create,
    update,
    delete: remove,
    listRecentByUser,
    sumCommittedCents,
    transaction,
  });

  const updatePayoutProfile = vi.fn<UsersService['updatePayoutProfile']>(async () => undefined);
  const users = fake<UsersService>({
    getById: vi.fn<UsersService['getById']>(async () => seekerRecord()),
    updatePayoutProfile,
  });
  const resumes = fake<ResumesService>({
    countPublishedByOwner: vi.fn(async () => 0),
  });
  const purchases = fake<PurchasesService>({
    ownerSalesCents: vi.fn(async () => options.availableCents ?? 100_00),
  });
  const uploads = fake<UploadsService>({
    exists: vi.fn<UploadsService['exists']>(async () => true),
  });
  const auditRecord = vi.fn(async () => undefined);
  const audit = fake<AuditService>({ record: auditRecord });
  const config = testConfig({
    PAYOUT_MIN_CENTS: '2500',
    RESUME_REWARD_CENTS: '10',
    ...options.configOverrides,
  });

  const service = createPayoutsService({
    repo,
    users,
    resumes,
    purchases,
    uploads,
    audit,
    config,
  });
  return {
    service,
    repo,
    findById,
    findByIdempotencyKey,
    findByReceiptFileId,
    findPendingForUser,
    create,
    update,
    remove,
    transactionCalls: () => transactionCalls,
    sumCommittedCents,
    updatePayoutProfile,
    auditRecord,
    uploads,
  };
}

const context = auditContext({ actorId: 'seeker-1' });
const validInput = { amount: 25 };

describe('payouts service', () => {
  it('rejects amounts below the configured minimum', async () => {
    const { service, transactionCalls } = setup();

    await expect(service.request(seeker, { amount: 24.99 }, undefined, context)).rejects.toMatchObject({
      code: 'PAYOUT_BELOW_MINIMUM',
      statusCode: 400,
    });
    expect(transactionCalls()).toBe(0);
  });

  it('rejects a second payout while one is pending or approved', async () => {
    const { service, findPendingForUser, create } = setup();
    findPendingForUser.mockResolvedValueOnce({ id: 'payout-old', status: 'APPROVED' });

    await expect(service.request(seeker, validInput, undefined, context)).rejects.toMatchObject({
      code: 'PAYOUT_PENDING',
      statusCode: 400,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects withdrawing more than the available balance', async () => {
    const { service, create } = setup({ availableCents: 2000 });

    await expect(service.request(seeker, validInput, undefined, context)).rejects.toMatchObject({
      code: 'PAYOUT_EXCEEDS_AVAILABLE',
      statusCode: 400,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('requires a bank account or KHQR method', async () => {
    const base = setup();
    const emptyProfileService = createPayoutsService({
      repo: base.repo,
      users: fake<UsersService>({
        getById: vi.fn(async () =>
          seekerRecord({
            bankName: null,
            bankAccountName: null,
            bankAccountNumber: null,
            bankKhqrUrl: null,
          }),
        ),
        updatePayoutProfile: vi.fn(async () => undefined),
      }),
      resumes: fake<ResumesService>({ countPublishedByOwner: vi.fn(async () => 0) }),
      purchases: fake<PurchasesService>({ ownerSalesCents: vi.fn(async () => 100_00) }),
      uploads: fake<UploadsService>({ exists: vi.fn(async () => true) }),
      audit: fake<AuditService>({ record: vi.fn(async () => undefined) }),
      config: testConfig({ PAYOUT_MIN_CENTS: '2500' }),
    });

    await expect(emptyProfileService.request(seeker, validInput, undefined, context)).rejects.toMatchObject({
      code: 'PAYOUT_METHOD_REQUIRED',
      statusCode: 400,
    });
  });

  it('creates a pending payout with the active key and saves the payout profile in one transaction', async () => {
    const { service, create, transactionCalls, updatePayoutProfile, auditRecord } = setup();

    const result = await service.request(seeker, validInput, undefined, context);

    expect(result.payout.status).toBe('PENDING');
    expect(transactionCalls()).toBe(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'seeker-1',
        amountCents: 2500,
        status: 'PENDING',
        activeKey: 'pending:seeker-1',
        bankName: 'ABA',
      }),
      expect.anything(),
    );
    expect(updatePayoutProfile).toHaveBeenCalledWith(
      'seeker-1',
      expect.objectContaining({ bankName: 'ABA', bankAccountNumber: '001234567' }),
      expect.anything(),
    );
    expect(auditRecord).toHaveBeenCalledWith(expect.objectContaining({ action: 'PAYOUT_REQUESTED' }));
  });

  it('replays a payout request with the same idempotency key for the same user', async () => {
    const { service, findByIdempotencyKey, create } = setup();
    findByIdempotencyKey.mockResolvedValueOnce(
      payoutRecord({ id: 'payout-replayed', idempotencyKey: 'payout-key' }),
    );

    const result = await service.request(seeker, validInput, 'payout-key', context);

    expect(result.payout.id).toBe('payout-replayed');
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an idempotency key belonging to a different user', async () => {
    const { service, findByIdempotencyKey } = setup();
    findByIdempotencyKey.mockResolvedValueOnce(
      payoutRecord({ id: 'other-user-payout', userId: 'someone-else', idempotencyKey: 'shared-key' }),
    );

    await expect(service.request(seeker, validInput, 'shared-key', context)).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_CONFLICT',
      statusCode: 409,
    });
  });

  it('cancels only the owner pending payout request', async () => {
    const { service, findById, remove } = setup();
    findById.mockResolvedValueOnce(payoutRecord({ userId: 'someone-else' }));

    await expect(service.cancel(seeker, 'payout-1', context)).rejects.toMatchObject({
      code: 'PAYOUT_FORBIDDEN',
      statusCode: 403,
    });

    findById.mockResolvedValueOnce(payoutRecord({ status: 'PAID' }));
    await expect(service.cancel(seeker, 'payout-1', context)).rejects.toMatchObject({
      code: 'PAYOUT_NOT_PENDING',
      statusCode: 400,
    });

    findById.mockResolvedValueOnce(payoutRecord({ status: 'PENDING' }));
    await service.cancel(seeker, 'payout-1', context);
    expect(remove).toHaveBeenCalledWith('payout-1');
  });

  it('returns the payout owner for a receipt file and null for other files', async () => {
    const { service, findByReceiptFileId } = setup();
    findByReceiptFileId.mockResolvedValueOnce({ userId: 'seeker-1' });

    await expect(service.receiptOwnerId('file-1')).resolves.toBe('seeker-1');
    await expect(service.receiptOwnerId('file-2')).resolves.toBeNull();
  });

  it('validates admin status transitions, rejection reasons and receipt files', async () => {
    const { service, findById, update } = setup();

    await expect(service.adminUpdate('admin-1', 'payout-1', {}, context)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      statusCode: 400,
    });

    findById.mockResolvedValueOnce(payoutRecord({ status: 'PAID' }));
    await expect(
      service.adminUpdate('admin-1', 'payout-1', { status: 'APPROVED' }, context),
    ).rejects.toMatchObject({ code: 'PAYOUT_FINALIZED', statusCode: 400 });

    findById.mockResolvedValueOnce(payoutRecord({ status: 'PENDING' }));
    await expect(
      service.adminUpdate('admin-1', 'payout-1', { status: 'REJECTED' }, context),
    ).rejects.toMatchObject({ code: 'REASON_REQUIRED', statusCode: 400 });

    findById.mockResolvedValueOnce(payoutRecord({ status: 'PENDING' }));
    update.mockResolvedValueOnce(payoutRecord({ status: 'PAID', activeKey: null }));
    const paid = await service.adminUpdate('admin-1', 'payout-1', { status: 'PAID' }, context);
    expect(paid.status).toBe('PAID');
    expect(update).toHaveBeenCalledWith(
      'payout-1',
      expect.objectContaining({ status: 'PAID', activeKey: null }),
    );
  });
});
