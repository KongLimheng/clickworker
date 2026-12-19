import type { Prisma, Selection } from '@repo/db';
import { describe, expect, it, vi } from 'vitest';

import type { Actor } from '../../shared/types.js';
import { auditContext, fake } from '../../test/helpers/fakes.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import { createSelectionsService } from './selections.service.js';
import type { SelectionRecord, SelectionsRepository } from './selections.repository.js';

type ResumeRecord = Awaited<ReturnType<ResumesService['getRecord']>>;
type Tx = Prisma.TransactionClient;

const employer: Actor = { id: 'employer-1', role: 'EMPLOYER' };

function selectionRecord(overrides: Partial<Selection> = {}): SelectionRecord {
  return {
    id: 'selection-1',
    resumeId: 'resume-1',
    employerId: employer.id,
    status: 'WITHDRAWN',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function setup(options: { selection?: SelectionRecord; unlocked?: boolean; selectable?: boolean } = {}) {
  const tx = fake<Tx>({});
  const findById = vi.fn<SelectionsRepository['findById']>(
    async () => options.selection ?? selectionRecord(),
  );
  const update = vi.fn<SelectionsRepository['update']>(async (_id, data) =>
    selectionRecord(typeof data.status === 'string' ? { status: data.status } : {}),
  );
  const repo = fake<SelectionsRepository>({
    findById,
    update,
    transaction: async (fn) => fn(tx),
  });

  const getRecord = vi.fn<ResumesService['getRecord']>(async () =>
    fake<ResumeRecord>({
      id: 'resume-1',
      published: options.selectable ?? true,
      approval: 'APPROVED',
      status: 'AVAILABLE',
    }),
  );
  const markHired = vi.fn<ResumesService['markHired']>(async () => undefined);
  const resumes = fake<ResumesService>({ getRecord, markHired });

  const hasActiveUnlock = vi.fn<PurchasesService['hasActiveUnlock']>(async () => options.unlocked ?? false);
  const purchases = fake<PurchasesService>({ hasActiveUnlock });

  const record = vi.fn<AuditService['record']>(async () => undefined);
  const audit = fake<AuditService>({ record });

  const service = createSelectionsService({ repo, resumes, purchases, audit });

  return { service, findById, update, getRecord, markHired, hasActiveUnlock, record };
}

const context = auditContext({ actorId: employer.id });

describe('selections service', () => {
  it('rejects reactivating a withdrawn selection when the unlock is no longer active', async () => {
    const { service, update, hasActiveUnlock } = setup({
      selection: selectionRecord({ status: 'WITHDRAWN' }),
      unlocked: false,
    });

    await expect(service.update(employer, 'selection-1', 'SELECTED', context)).rejects.toMatchObject({
      code: 'SELECTION_UNLOCK_REQUIRED',
      statusCode: 403,
    });
    expect(hasActiveUnlock).toHaveBeenCalledWith(employer.id, 'resume-1');
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects hiring without an active unlock', async () => {
    const { service, update, markHired } = setup({
      selection: selectionRecord({ status: 'SELECTED' }),
      unlocked: false,
    });

    await expect(service.update(employer, 'selection-1', 'HIRED', context)).rejects.toMatchObject({
      code: 'SELECTION_UNLOCK_REQUIRED',
      statusCode: 403,
    });
    expect(update).not.toHaveBeenCalled();
    expect(markHired).not.toHaveBeenCalled();
  });

  it('allows withdrawing a selected resume without an active unlock', async () => {
    const { service, update, hasActiveUnlock } = setup({
      selection: selectionRecord({ status: 'SELECTED' }),
      unlocked: false,
    });

    const result = await service.update(employer, 'selection-1', 'WITHDRAWN', context);

    expect(result.status).toBe('WITHDRAWN');
    expect(update).toHaveBeenCalledWith('selection-1', { status: 'WITHDRAWN' }, expect.anything());
    expect(hasActiveUnlock).not.toHaveBeenCalled();
  });

  it('reactivates a withdrawn selection when the resume is selectable and still unlocked', async () => {
    const { service, update, hasActiveUnlock } = setup({
      selection: selectionRecord({ status: 'WITHDRAWN' }),
      unlocked: true,
    });

    const result = await service.update(employer, 'selection-1', 'SELECTED', context);

    expect(result.status).toBe('SELECTED');
    expect(hasActiveUnlock).toHaveBeenCalledWith(employer.id, 'resume-1');
    expect(update).toHaveBeenCalledWith('selection-1', { status: 'SELECTED' }, expect.anything());
  });

  it('rejects reactivating when the resume is no longer selectable', async () => {
    const { service, update } = setup({
      selection: selectionRecord({ status: 'WITHDRAWN' }),
      unlocked: true,
      selectable: false,
    });

    await expect(service.update(employer, 'selection-1', 'SELECTED', context)).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(update).not.toHaveBeenCalled();
  });
});
