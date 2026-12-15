import { z } from 'zod';

export const IdSchema = z.string().trim().min(1, 'ID is required').max(64);

export const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const PaginationQuerySchema = z.object(paginationShape);

export const IdParamsSchema = z.object({ id: IdSchema });

export type PaginationInput = z.infer<typeof PaginationQuerySchema>;

/** Optional `Idempotency-Key` header for critical write endpoints. */
export const idempotencyKeyHeaderSchema = z.object({
  'idempotency-key': z.string().trim().min(1).max(128).optional(),
});
