import { UnrecoverableError, type Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { PurchasesService } from '../modules/purchases/purchases.service.js';
import { fake } from '../test/helpers/fakes.js';
import { createExpirePaymentsJob } from './expire-payments.job.js';

function setup() {
  const expirePendingPayments = vi.fn<PurchasesService['expirePendingPayments']>(async () => ({
    expiredPayments: 2,
    closedPurchases: 1,
  }));
  const purchases = fake<PurchasesService>({ expirePendingPayments });
  return { job: createExpirePaymentsJob(purchases), expirePendingPayments };
}

describe('expire-payments job', () => {
  it('expires overdue pending payments and returns the counts', async () => {
    const { job, expirePendingPayments } = setup();

    const result = await job(fake<Job>({ data: {} }));

    expect(expirePendingPayments).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ expiredPayments: 2, closedPurchases: 1 });
  });

  it('rejects an invalid payload without touching payments', async () => {
    const { job, expirePendingPayments } = setup();

    await expect(job(fake<Job>({ data: { unexpected: 'value' } }))).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
    expect(expirePendingPayments).not.toHaveBeenCalled();
  });
});
