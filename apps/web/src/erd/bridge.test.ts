import { describe, expect, it, vi } from 'vitest';
import type { PaymentStatus, PurchaseDto, SelectionDto } from '@repo/contracts';

import { ApiError, ApiNetworkError } from '../lib/api';
import { createErdBridge, type ErdApiClient } from './bridge';
import {
  apiErrorMessage,
  formatRemaining,
  mapPurchaseToLegacy,
  mapSelectionToLegacy,
  paymentStatusLabel,
  remainingMs,
} from './map';
import { isApiBackedResumeId } from './resume-id';

const RESUME_ID = '11111111-1111-4111-8111-111111111111';
const EMPLOYER_ID = '22222222-2222-4222-8222-222222222222';
const SELECTION_ID = '33333333-3333-4333-8333-333333333333';

function selection(overrides: Partial<SelectionDto> = {}): SelectionDto {
  return {
    id: SELECTION_ID,
    resumeId: RESUME_ID,
    employerId: EMPLOYER_ID,
    status: 'SELECTED',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function purchase(overrides: Partial<PurchaseDto> = {}): PurchaseDto {
  return {
    id: 'purchase-1',
    resumeId: RESUME_ID,
    resumeHeadline: 'Civil Engineer',
    employerId: EMPLOYER_ID,
    companyName: 'VET Por Construction',
    amount: 4.5,
    listPrice: 4.5,
    ownerShare: 3.15,
    platformShare: 1.35,
    status: 'PENDING',
    free: false,
    paymentId: 'payment-1',
    paymentStatus: 'PENDING',
    paymentExpiresAt: '2026-01-02T00:00:00.000Z',
    paymentRef: 'CW-REF-1',
    txnId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    paidAt: null,
    refundedAt: null,
    ...overrides,
  };
}

function fakeClient() {
  const selections = {
    list: vi.fn(async () => ({ selections: [selection()] })),
    create: vi.fn(async (_resumeId: string) => ({ selection: selection() })),
    update: vi.fn(async (_id: string, payload: { status: string }) => ({
      selection: selection({ status: payload.status === 'HIRED' ? 'HIRED' : 'WITHDRAWN' }),
    })),
    remove: vi.fn(async (_id: string) => undefined),
  };
  const purchases = {
    mine: vi.fn(async (_filters?: { page?: number; limit?: number }) => ({
      data: [purchase()],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    })),
    khqr: vi.fn(async (_resumeId: string, _key?: string) => ({
      purchase: purchase(),
      payment: {
        reference: 'CW-REF-1',
        paymentId: 'payment-1',
        status: 'PENDING' as PaymentStatus,
        expiresAt: '2026-01-02T00:00:00.000Z',
        amount: 4.5,
        currency: 'USD',
        checkoutUrl: null,
        khqrImageUrl: null,
        instructions: [],
      },
    })),
    free: vi.fn(async (_resumeId: string, _key?: string) => ({
      purchase: purchase({ free: true, status: 'FREE' }),
      freeUnlocksLeft: 4,
    })),
    confirm: vi.fn(async (_id: string, _txnId: string) => ({
      purchase: purchase({ status: 'PAID', paymentStatus: 'PAID' }),
    })),
    get: vi.fn(async (_id: string) => ({ purchase: purchase() })),
    cancel: vi.fn(async (_id: string) => undefined),
  };
  const resumes = {
    quote: vi.fn(async (_id: string) => ({
      quote: {
        total: 4.5,
        priceCents: 450,
        breakdown: [],
        freeUnlocksLeft: 0,
        hasPurchased: false,
        pendingPayment: false,
      },
    })),
  };
  const ats = { add: vi.fn(async (_payload: unknown) => ({})) };
  return {
    client: { selections, purchases, resumes, ats } as unknown as ErdApiClient,
    selections,
    purchases,
    resumes,
    ats,
  };
}

describe('isApiBackedResumeId', () => {
  it('accepts UUIDs and rejects generated legacy ids', () => {
    expect(isApiBackedResumeId(RESUME_ID)).toBe(true);
    expect(isApiBackedResumeId('R-1712345678')).toBe(false);
    expect(isApiBackedResumeId('resume-1')).toBe(false);
    expect(isApiBackedResumeId(undefined)).toBe(false);
  });
});

describe('legacy mappers and formatting', () => {
  it('maps selection statuses to legacy labels', () => {
    expect(mapSelectionToLegacy(selection())).toEqual({
      id: SELECTION_ID,
      resumeId: RESUME_ID,
      employerId: EMPLOYER_ID,
      company: '',
      status: 'Selected',
      date: '2026-01-01T00:00:00.000Z',
    });
    expect(mapSelectionToLegacy(selection({ status: 'HIRED' }), 'Acme').status).toBe('Hired');
    expect(mapSelectionToLegacy(selection({ status: 'WITHDRAWN' })).status).toBe('Withdrawn');
  });

  it('maps API purchases into the legacy purchase shape', () => {
    const mapped = mapPurchaseToLegacy(purchase({ status: 'PAID', paymentStatus: 'PAID', txnId: 'TXN-1' }));
    expect(mapped).toMatchObject({
      id: 'purchase-1',
      resumeId: RESUME_ID,
      employerId: EMPLOYER_ID,
      company: 'VET Por Construction',
      amount: 4.5,
      ownerShare: 3.15,
      status: 'Paid',
      free: false,
      txnId: 'TXN-1',
      paymentId: 'payment-1',
      paymentStatus: 'PAID',
      paymentExpiresAt: '2026-01-02T00:00:00.000Z',
    });
    expect(mapped.createdAt).toBe(Date.parse('2026-01-01T00:00:00.000Z'));
    expect(mapPurchaseToLegacy(purchase({ status: 'FREE', free: true })).status).toBe('Free');
    expect(mapPurchaseToLegacy(purchase({ status: 'REFUNDED' })).status).toBe('Refunded');
  });

  it('formats payment status and expiry countdown', () => {
    expect(paymentStatusLabel('PENDING')).toBe('Waiting for payment');
    expect(paymentStatusLabel('EXPIRED')).toBe('Expired');
    expect(paymentStatusLabel(null)).toBe('Not started');
    const now = Date.parse('2026-01-01T00:00:00.000Z');
    expect(remainingMs('2026-01-01T00:01:05.000Z', now)).toBe(65_000);
    expect(remainingMs('2026-01-01T00:00:00.000Z', now)).toBe(0);
    expect(remainingMs('not-a-date', now)).toBeNull();
    expect(remainingMs(null, now)).toBeNull();
    expect(formatRemaining(65_000)).toBe('1:05');
    expect(formatRemaining(0)).toBe('0:00');
  });

  it('maps API error codes to readable messages', () => {
    expect(
      apiErrorMessage(new ApiError(409, { error: { code: 'PAYMENT_EXPIRED', message: 'expired' } })),
    ).toContain('expired');
    expect(
      apiErrorMessage(new ApiError(403, { error: { code: 'SELECTION_UNLOCK_REQUIRED', message: 'locked' } })),
    ).toContain('Unlock this resume');
    expect(apiErrorMessage(new ApiNetworkError(new Error('offline')))).toContain('Could not reach');
    expect(apiErrorMessage(new Error('Boom'), 'fallback')).toBe('Boom');
    expect(apiErrorMessage(null, 'fallback')).toBe('fallback');
  });
});

describe('createErdBridge', () => {
  it('creates a selection and best-effort adds the ATS candidate', async () => {
    const { client, selections, ats } = fakeClient();
    const bridge = createErdBridge(client);

    const result = await bridge.toggleSelection({ resumeId: RESUME_ID, score: 91 });

    expect(result).toEqual({ outcome: 'selected', selection: selection() });
    expect(selections.create).toHaveBeenCalledWith(RESUME_ID);
    expect(ats.add).toHaveBeenCalledWith({
      resumeId: RESUME_ID,
      stage: 'APPLIED',
      tag: 'Talent Board',
      score: 91,
    });
  });

  it('keeps the selection when adding the ATS candidate fails', async () => {
    const { client, ats } = fakeClient();
    ats.add.mockRejectedValueOnce(new ApiError(500, { error: { code: 'FAILED', message: 'no' } }));
    const bridge = createErdBridge(client);

    await expect(bridge.toggleSelection({ resumeId: RESUME_ID })).resolves.toMatchObject({
      outcome: 'selected',
    });
  });

  it('removes an existing selection without touching the pipeline', async () => {
    const { client, selections, ats } = fakeClient();
    const bridge = createErdBridge(client);

    await expect(bridge.toggleSelection({ resumeId: RESUME_ID, selectionId: SELECTION_ID })).resolves.toEqual(
      { outcome: 'removed' },
    );
    expect(selections.remove).toHaveBeenCalledWith(SELECTION_ID);
    expect(selections.create).not.toHaveBeenCalled();
    expect(ats.add).not.toHaveBeenCalled();
  });

  it('returns needs-unlock when the API refuses the selection for a locked resume', async () => {
    const { client, selections } = fakeClient();
    selections.create.mockRejectedValueOnce(
      new ApiError(403, {
        error: { code: 'SELECTION_UNLOCK_REQUIRED', message: 'Unlock this resume first' },
      }),
    );
    const bridge = createErdBridge(client);

    await expect(bridge.toggleSelection({ resumeId: RESUME_ID })).resolves.toEqual({
      outcome: 'needs-unlock',
    });
  });

  it('returns a readable error for other selection failures', async () => {
    const { client, selections } = fakeClient();
    selections.create.mockRejectedValueOnce(
      new ApiError(409, { error: { code: 'ALREADY_SELECTED', message: 'Already selected' } }),
    );
    const bridge = createErdBridge(client);

    await expect(bridge.toggleSelection({ resumeId: RESUME_ID })).resolves.toEqual({
      outcome: 'error',
      message: 'Already selected',
      code: 'ALREADY_SELECTED',
    });
  });

  it('marks selections hired or withdrawn and maps unlock errors', async () => {
    const { client, selections } = fakeClient();
    const bridge = createErdBridge(client);

    await expect(bridge.hireSelection(SELECTION_ID)).resolves.toMatchObject({
      outcome: 'updated',
      selection: { status: 'HIRED' },
    });
    expect(selections.update).toHaveBeenCalledWith(SELECTION_ID, { status: 'HIRED' });

    selections.update.mockRejectedValueOnce(
      new ApiError(403, {
        error: { code: 'SELECTION_UNLOCK_REQUIRED', message: 'Unlocked was refunded' },
      }),
    );
    await expect(bridge.withdrawSelection(SELECTION_ID)).resolves.toEqual({ outcome: 'needs-unlock' });
  });

  it('syncs selections and paginated purchases through snapshot hooks', async () => {
    const { client, purchases } = fakeClient();
    purchases.mine
      .mockResolvedValueOnce({
        data: [purchase()],
        meta: { page: 1, limit: 100, total: 2, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [purchase({ id: 'purchase-2', status: 'PAID', paymentStatus: 'PAID' })],
        meta: { page: 2, limit: 100, total: 2, totalPages: 2 },
      });
    const onSelections = vi.fn();
    const onPurchases = vi.fn();
    const bridge = createErdBridge(client, { onSelections, onPurchases });

    await bridge.refreshSnapshots();

    expect(onSelections).toHaveBeenCalledWith([
      expect.objectContaining({ id: SELECTION_ID, status: 'Selected' }),
    ]);
    expect(purchases.mine).toHaveBeenCalledTimes(2);
    expect(purchases.mine).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(purchases.mine).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });
    expect(onPurchases).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'purchase-1', status: 'Pending' }),
      expect.objectContaining({ id: 'purchase-2', status: 'Paid' }),
    ]);

    bridge.clearSnapshots();
    expect(onSelections).toHaveBeenLastCalledWith([]);
    expect(onPurchases).toHaveBeenLastCalledWith([]);
  });

  it('delegates payment calls with an idempotency key and exposes quote/purchase helpers', async () => {
    const { client, purchases, resumes } = fakeClient();
    const bridge = createErdBridge(client);

    await bridge.getQuote(RESUME_ID);
    await bridge.createKhqr(RESUME_ID);
    await bridge.createFreePurchase(RESUME_ID);
    await bridge.confirmPurchase('purchase-1', 'TXN-1234');
    await bridge.getPurchase('purchase-1');
    await bridge.cancelPurchase('purchase-1');

    expect(resumes.quote).toHaveBeenCalledWith(RESUME_ID);
    const khqrKey = purchases.khqr.mock.calls[0]?.[1];
    const freeKey = purchases.free.mock.calls[0]?.[1];
    expect(typeof khqrKey).toBe('string');
    expect(khqrKey?.length ?? 0).toBeGreaterThan(8);
    expect(typeof freeKey).toBe('string');
    expect(purchases.confirm).toHaveBeenCalledWith('purchase-1', 'TXN-1234');
    expect(purchases.get).toHaveBeenCalledWith('purchase-1');
    expect(purchases.cancel).toHaveBeenCalledWith('purchase-1');
    expect(bridge.isApiResumeId(RESUME_ID)).toBe(true);
  });
});
