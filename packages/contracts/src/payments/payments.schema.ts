import { z } from 'zod';

import { PaymentStatusSchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema } from '../common/ids.schema.js';

/** Payment attempt for a resume unlock (srv_payments). Amounts stay in integer cents. */
export const PaymentSchema = z
  .object({
    id: z.string(),
    ref: z.string(),
    employerId: IdSchema,
    resumeId: IdSchema,
    amountCents: z.number().int().nonnegative(),
    status: PaymentStatusSchema,
    txnId: z.string().nullable(),
    expiresAt: IsoDateSchema,
    createdAt: IsoDateSchema,
    updatedAt: IsoDateSchema,
  })
  .meta({ description: 'Payment attempt for a resume unlock.' });

export type PaymentDto = z.infer<typeof PaymentSchema>;

export const PaymentResponseSchema = z.object({ payment: PaymentSchema });

export const PaymentListSchema = z.object({ payments: z.array(PaymentSchema) });

/** Server-side price registry row (srv_resume_prices): one per resume. */
export const ResumePriceSchema = z
  .object({
    resumeId: IdSchema,
    ownerId: IdSchema,
    priceCents: z.number().int().nonnegative(),
    createdAt: IsoDateSchema,
    updatedAt: IsoDateSchema,
  })
  .meta({ description: 'Registered unlock price for a resume.' });

export type ResumePriceDto = z.infer<typeof ResumePriceSchema>;

export const ResumePriceResponseSchema = z.object({ price: ResumePriceSchema });
