import type { PurchaseDto } from '@repo/contracts';

import type { PurchaseRecord } from './purchases.repository.js';

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function serializePurchase(purchase: PurchaseRecord): PurchaseDto {
  return {
    id: purchase.id,
    resumeId: purchase.resumeId,
    resumeHeadline: purchase.resume.headline,
    employerId: purchase.employerId,
    companyName: purchase.employer.companyName ?? '',
    amount: purchase.amountCents / 100,
    listPrice: purchase.listPriceCents / 100,
    ownerShare: purchase.ownerShareCents / 100,
    platformShare: purchase.platformShareCents / 100,
    status: purchase.status,
    free: purchase.free || purchase.status === 'FREE',
    paymentId: purchase.paymentId,
    paymentStatus: purchase.payment?.status ?? null,
    paymentExpiresAt: purchase.payment ? purchase.payment.expiresAt.toISOString() : null,
    paymentRef: purchase.paymentRef,
    txnId: purchase.txnId,
    createdAt: purchase.createdAt.toISOString(),
    paidAt: iso(purchase.verifiedAt),
    refundedAt: iso(purchase.refundedAt),
  };
}
