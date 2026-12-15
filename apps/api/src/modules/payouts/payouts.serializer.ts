import type { AdminPayoutDto, PayoutDto } from '@repo/contracts';
import type { PayoutRequest } from '@repo/db';

import { iso } from '../../shared/serializers.js';
import type { AdminPayoutRecord } from './payouts.repository.js';

export function serializePayout(payout: PayoutRequest): PayoutDto {
  return {
    id: payout.id,
    userId: payout.userId,
    userName: payout.userName,
    amount: payout.amountCents / 100,
    resumeCount: payout.resumeCount,
    status: payout.status,
    bankName: payout.bankName,
    accountName: payout.accountName,
    accountNumber: payout.accountNumber,
    hasKhqr: payout.hasKhqr,
    rejectionReason: payout.rejectionReason,
    createdAt: payout.createdAt.toISOString(),
    processedAt: iso(payout.processedAt),
  };
}

export function serializeAdminPayout(payout: AdminPayoutRecord): AdminPayoutDto {
  return {
    ...serializePayout(payout),
    processedBy: payout.processedBy,
    receipt: payout.receipt,
  };
}
