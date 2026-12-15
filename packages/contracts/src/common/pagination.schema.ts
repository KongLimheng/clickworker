import { z } from 'zod';

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(1),
});

export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export type Paginated<T> = { data: T[]; meta: PaginationMeta };

export function PaginatedSchema<T extends z.ZodType>(item: T) {
  return z.object({ data: z.array(item), meta: PaginationMetaSchema });
}
