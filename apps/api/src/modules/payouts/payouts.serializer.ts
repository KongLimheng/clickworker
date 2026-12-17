import type { AdminPayoutDto, PayoutDto } from '@repo/contracts';

import { iso } from '../../shared/serializers.js';
import type { AdminPayoutRecord, PayoutRecord } from './payouts.repository.js';

export function serializePayout(payout: PayoutRecord): PayoutDto {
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
    receipt: payout.receipt,
    createdAt: payout.createdAt.toISOString(),
    processedAt: iso(payout.processedAt),
  };
}

export function serializeAdminPayout(payout: AdminPayoutRecord): AdminPayoutDto {
  return {
    ...serializePayout(payout),
    processedBy: payout.processedBy,
  };
}
