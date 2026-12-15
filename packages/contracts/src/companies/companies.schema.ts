import { z } from 'zod';

import { IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
export const CompanySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().nullable(),
  logoUrl: z.string().nullable(),
  sector: z.string().nullable(),
  size: z.string().nullable(),
  address: z.string().nullable(),
  website: z.string().nullable(),
  description: z.string().nullable(),
  contactName: z.string().nullable(),
  contactTitle: z.string().nullable(),
  openJobs: z.number().int().min(0),
  createdAt: IsoDateSchema,
});

export type CompanyDto = z.infer<typeof CompanySchema>;

export const CompanyResponseSchema = z.object({ company: CompanySchema });

export const CompanyListSchema = PaginatedSchema(CompanySchema);

export const CompanyListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  sector: z.string().trim().max(120).optional(),
});

export const CompanySlugParamsSchema = z.object({ slug: z.string().min(1).max(120) });
