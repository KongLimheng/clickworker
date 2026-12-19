import { UnrecoverableError, type Job } from 'bullmq';

import type { PurchasesService } from '../modules/purchases/purchases.service.js';
import { expirePaymentsPayloadSchema } from './expire-payments.schema.js';

export function createExpirePaymentsJob(purchases: PurchasesService) {
  return async (job: Job): Promise<{ expiredPayments: number; closedPurchases: number }> => {
    const parsed = expirePaymentsPayloadSchema.safeParse(job.data);
    if (!parsed.success) {
      throw new UnrecoverableError('Invalid payload for expire-payments job');
    }
    return purchases.expirePendingPayments();
  };
}
