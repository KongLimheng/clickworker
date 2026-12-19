/**
 * Pure mapping/formatting helpers shared by the ERD bridge and the legacy
 * screens. No DOM or network access lives here.
 */
import type { PaymentStatus, PurchaseDto, SelectionDto, SelectionStatus } from '@repo/contracts';

import { ApiError, ApiNetworkError } from '../lib/api';

export type LegacySelectionStatus = 'Selected' | 'Hired' | 'Withdrawn';

/** Shape the legacy talent board, resume details and dashboard read. */
export interface LegacySelection {
  id: string;
  resumeId: string;
  employerId: string;
  company: string;
  status: LegacySelectionStatus;
  date: string;
}

export type LegacyPurchaseStatus = 'Pending' | 'Paid' | 'Free' | 'Refunded';

/** Shape the legacy purchases list (hasPurchased, free unlocks, dashboard) reads. */
export interface LegacyPurchase {
  id: string;
  resumeId: string;
  employerId: string;
  company: string;
  amount: number;
  listPrice: number;
  ownerShare: number;
  ref: string | null;
  txnId: string | null;
  status: LegacyPurchaseStatus;
  free: boolean;
  createdAt: number;
  paymentId: string | null;
  paymentStatus: PaymentStatus | null;
  paymentExpiresAt: string | null;
}

export function selectionStatusToLegacy(status: SelectionStatus): LegacySelectionStatus {
  if (status === 'HIRED') return 'Hired';
  if (status === 'WITHDRAWN') return 'Withdrawn';
  return 'Selected';
}

export function mapSelectionToLegacy(selection: SelectionDto, company = ''): LegacySelection {
  return {
    id: selection.id,
    resumeId: selection.resumeId,
    employerId: selection.employerId,
    company,
    status: selectionStatusToLegacy(selection.status),
    date: selection.createdAt,
  };
}

export function purchaseStatusToLegacy(status: PurchaseDto['status']): LegacyPurchaseStatus {
  if (status === 'PAID') return 'Paid';
  if (status === 'FREE') return 'Free';
  if (status === 'REFUNDED') return 'Refunded';
  return 'Pending';
}

export function mapPurchaseToLegacy(purchase: PurchaseDto): LegacyPurchase {
  const createdAt = Date.parse(purchase.createdAt);
  return {
    id: purchase.id,
    resumeId: purchase.resumeId,
    employerId: purchase.employerId,
    company: purchase.companyName,
    amount: purchase.amount,
    listPrice: purchase.listPrice,
    ownerShare: purchase.ownerShare,
    ref: purchase.paymentRef,
    txnId: purchase.txnId,
    status: purchaseStatusToLegacy(purchase.status),
    free: purchase.free,
    createdAt: Number.isFinite(createdAt) ? createdAt : 0,
    paymentId: purchase.paymentId,
    paymentStatus: purchase.paymentStatus,
    paymentExpiresAt: purchase.paymentExpiresAt,
  };
}

/** Human label for the Payment status badge in the pay modal. */
export function paymentStatusLabel(status: PaymentStatus | null | undefined): string {
  switch (status) {
    case 'PAID':
      return 'Paid';
    case 'EXPIRED':
      return 'Expired';
    case 'FAILED':
      return 'Failed';
    case 'REFUNDED':
      return 'Refunded';
    case 'PENDING':
      return 'Waiting for payment';
    default:
      return 'Not started';
  }
}

/** Milliseconds until the payment expires, or null when there is no valid date. */
export function remainingMs(expiresAt: string | null | undefined, now: number): number | null {
  if (!expiresAt) return null;
  const target = Date.parse(expiresAt);
  if (!Number.isFinite(target)) return null;
  return Math.max(0, target - now);
}

/** Formats remaining time as m:ss for the expiry countdown. */
export function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Maps API failures to short, human messages the legacy toast/alert can show. */
export function apiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof ApiNetworkError) {
    return 'Could not reach the API. Check your connection and try again.';
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'PAYMENT_EXPIRED':
        return 'This payment expired. Get a new QR code to try again.';
      case 'SELECTION_UNLOCK_REQUIRED':
        return 'Unlock this resume before selecting it for hire.';
      case 'UNAUTHORIZED':
      case 'INVALID_TOKEN':
        return 'Please sign in again to continue.';
      default:
        return error.message || fallback;
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** True when the API rejected the action for a specific error code. */
export function hasApiCode(error: unknown, code: string): boolean {
  return error instanceof ApiError && error.code === code;
}
