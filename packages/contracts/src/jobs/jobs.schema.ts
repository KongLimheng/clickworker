import { z } from 'zod';

import { JobStatusSchema, JobTypeSchema, SalaryPeriodSchema } from '../common/enums.schema.js';
import { IsoDateSchema, NullableIsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
import { UrlFieldSchema } from '../common/primitives.schema.js';
export const SalarySchema = z.object({
  min: z.number().int().nullable(),
  max: z.number().int().nullable(),
  currency: z.string(),
  period: SalaryPeriodSchema,
  negotiable: z.boolean(),
  text: z.string(),
});

export type SalaryDto = z.infer<typeof SalarySchema>;

export const JobSchema = z.object({
  id: z.string(),
  employerId: z.string(),
  title: z.string(),
  khmerTitle: z.string().nullable(),
  companyName: z.string(),
  companyLogoUrl: z.string().nullable(),
  coverUrl: z.string().nullable(),
  category: z.string(),
  type: JobTypeSchema,
  status: JobStatusSchema,
  salary: SalarySchema,
  location: z.string(),
  posts: z.number().int(),
  schedule: z.string().nullable(),
  description: z.string(),
  requirements: z.array(z.string()),
  benefits: z.array(z.string()),
  views: z.number().int(),
  publishedAt: NullableIsoDateSchema,
  expiresAt: NullableIsoDateSchema,
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
  savedByMe: z.boolean().optional(),
  appliedByMe: z.boolean().optional(),
});

export type JobDto = z.infer<typeof JobSchema>;

export const JobResponseSchema = z.object({ job: JobSchema });

export const JobListSchema = PaginatedSchema(JobSchema);

export const JobListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  type: JobTypeSchema.optional(),
  location: z.string().trim().max(120).optional(),
  employerId: z.string().trim().max(64).optional(),
  minSalary: z.coerce.number().int().min(0).optional(),
  maxSalary: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['newest', 'salary', 'popular']).default('newest'),
});

export const MyJobsQuerySchema = PaginationQuerySchema.extend({
  status: JobStatusSchema.optional(),
  q: z.string().trim().max(200).optional(),
});

const jobFields = {
  title: z.string().trim().min(3).max(160),
  khmerTitle: z.string().trim().max(200).nullable().optional(),
  coverUrl: UrlFieldSchema,
  category: z.string().trim().min(2).max(120),
  type: JobTypeSchema,
  salaryMin: z.number().int().min(0).max(1_000_000).nullable().optional(),
  salaryMax: z.number().int().min(0).max(1_000_000).nullable().optional(),
  salaryPeriod: SalaryPeriodSchema.default('MONTH'),
  salaryNegotiable: z.boolean().default(false),
  location: z.string().trim().min(2).max(120),
  posts: z.number().int().min(1).max(999).default(1),
  schedule: z.string().trim().max(200).nullable().optional(),
  description: z.string().trim().min(20).max(20_000),
  requirements: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
  benefits: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
};

export const CreateJobRequestSchema = z
  .strictObject({
    ...jobFields,
    status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
    expiresAt: z.coerce.date().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.salaryMin != null && data.salaryMax != null && data.salaryMin > data.salaryMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['salaryMax'],
        message: 'Maximum salary must be at least the minimum',
      });
    }
    if (data.expiresAt && data.expiresAt.getTime() <= Date.now()) {
      ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'Expiry date must be in the future' });
    }
  });

export const UpdateJobRequestSchema = z
  .strictObject({
    title: jobFields.title.optional(),
    khmerTitle: jobFields.khmerTitle,
    coverUrl: jobFields.coverUrl,
    category: jobFields.category.optional(),
    type: jobFields.type.optional(),
    salaryMin: jobFields.salaryMin,
    salaryMax: jobFields.salaryMax,
    salaryPeriod: SalaryPeriodSchema.optional(),
    salaryNegotiable: z.boolean().optional(),
    location: jobFields.location.optional(),
    posts: z.number().int().min(1).max(999).optional(),
    schedule: jobFields.schedule,
    description: jobFields.description.optional(),
    requirements: z.array(z.string().trim().min(1).max(500)).max(30).optional(),
    benefits: z.array(z.string().trim().min(1).max(200)).max(30).optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'CLOSED']).optional(),
    expiresAt: z.coerce.date().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.salaryMin != null && data.salaryMax != null && data.salaryMin > data.salaryMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['salaryMax'],
        message: 'Maximum salary must be at least the minimum',
      });
    }
    if (data.expiresAt && data.expiresAt.getTime() <= Date.now()) {
      ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'Expiry date must be in the future' });
    }
  });
