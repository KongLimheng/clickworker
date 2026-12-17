import { z } from 'zod';

import { BankSchema, PayoutStatusSchema } from '../common/enums.schema.js';
import { IsoDateSchema, NullableIsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
export const PayoutReceiptSchema = z.object({
  id: z.string(),
  originalName: z.string(),
  mimeType: z.string(),
  size: z.number().int(),
});

export const PayoutSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  amount: z.number(),
  resumeCount: z.number().int(),
  status: PayoutStatusSchema,
  bankName: z.string().nullable(),
  accountName: z.string().nullable(),
  accountNumber: z.string().nullable(),
  hasKhqr: z.boolean(),
  rejectionReason: z.string().nullable(),
  receipt: PayoutReceiptSchema.nullable(),
  createdAt: IsoDateSchema,
  processedAt: NullableIsoDateSchema,
});

export type PayoutDto = z.infer<typeof PayoutSchema>;

export const EarningsSummarySchema = z.object({
  publishedResumes: z.number().int(),
  rewardEarnings: z.number(),
  salesEarnings: z.number(),
  totalEarned: z.number(),
  committed: z.number(),
  available: z.number(),
  minimumPayout: z.number(),
  pendingRequest: PayoutSchema.nullable(),
  requests: z.array(PayoutSchema),
});

export type EarningsSummary = z.infer<typeof EarningsSummarySchema>;

export const PayoutResponseSchema = z.object({ payout: PayoutSchema });

export const PayoutListSchema = PaginatedSchema(PayoutSchema);

export const EarningsResponseSchema = z.object({
  earnings: EarningsSummarySchema,
  payoutProfile: z.object({
    bankName: z.string().nullable(),
    accountName: z.string().nullable(),
    accountNumber: z.string().nullable(),
    hasKhqr: z.boolean(),
    khqrUrl: z.string().nullable(),
  }),
});

export const PayoutRequestResponseSchema = z.object({
  payout: PayoutSchema,
  earnings: EarningsSummarySchema,
});

export const PayoutListQuerySchema = PaginationQuerySchema.extend({
  status: PayoutStatusSchema.optional(),
});

export const RequestPayoutRequestSchema = z.strictObject({
  amount: z.number().positive('Enter the amount you want to withdraw').max(1_000_000),
  bankName: BankSchema.nullable().optional(),
  accountName: z.string().trim().min(2).max(120).nullable().optional(),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9 -]{5,30}$/)
    .nullable()
    .optional(),
  khqrUrl: z.url().max(2048).nullable().optional(),
});
