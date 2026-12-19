import { z } from 'zod';

import { PaymentStatusSchema, PurchaseStatusSchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema, NullableIsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
export const PurchaseSchema = z.object({
  id: z.string(),
  resumeId: z.string(),
  resumeHeadline: z.string(),
  employerId: z.string(),
  companyName: z.string(),
  amount: z.number(),
  listPrice: z.number(),
  ownerShare: z.number(),
  platformShare: z.number(),
  status: PurchaseStatusSchema,
  free: z.boolean(),
  paymentId: z.string().nullable(),
  paymentStatus: PaymentStatusSchema.nullable(),
  paymentExpiresAt: NullableIsoDateSchema,
  paymentRef: z.string().nullable(),
  txnId: z.string().nullable(),
  createdAt: IsoDateSchema,
  paidAt: NullableIsoDateSchema,
  refundedAt: NullableIsoDateSchema,
});

export type PurchaseDto = z.infer<typeof PurchaseSchema>;

export const PaymentInstructionsSchema = z.object({
  reference: z.string().nullable(),
  paymentId: z.string().nullable(),
  status: PaymentStatusSchema.nullable(),
  expiresAt: NullableIsoDateSchema,
  amount: z.number(),
  currency: z.string(),
  checkoutUrl: z.string().nullable(),
  khqrImageUrl: z.string().nullable(),
  instructions: z.array(z.string()),
});

export const PurchaseResponseSchema = z.object({ purchase: PurchaseSchema });

export const PurchaseListSchema = PaginatedSchema(PurchaseSchema);

export const FreePurchaseResponseSchema = PurchaseResponseSchema.extend({
  freeUnlocksLeft: z.number().int(),
});

export const KhqrPurchaseResponseSchema = z.object({
  purchase: PurchaseSchema,
  payment: PaymentInstructionsSchema,
  message: z.string().optional(),
});

export const PurchaseListQuerySchema = PaginationQuerySchema.extend({
  status: PurchaseStatusSchema.optional(),
  employerId: IdSchema.optional(),
  ownerId: IdSchema.optional(),
});

export const PurchaseResumeRequestSchema = z.strictObject({ resumeId: IdSchema });

export const ConfirmPurchaseRequestSchema = z.strictObject({
  txnId: z.string().trim().min(4, 'Enter the transaction ID from your receipt').max(120),
});
