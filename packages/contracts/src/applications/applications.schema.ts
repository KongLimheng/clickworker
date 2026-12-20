import { z } from 'zod';

import { ApplicationStageSchema, JobTypeSchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
import { SalarySchema } from '../jobs/jobs.schema.js';
export const ApplicationJobSchema = z.object({
  id: z.string(),
  title: z.string(),
  companyName: z.string(),
  companyLogoUrl: z.string().nullable(),
  category: z.string(),
  type: JobTypeSchema,
  location: z.string(),
  salary: SalarySchema,
});

export const ApplicationResumeSchema = z.object({
  id: z.string(),
  headline: z.string(),
  applicantName: z.string(),
  photoUrl: z.string().nullable(),
});

export const ApplicationSeekerSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  photoUrl: z.string().nullable(),
});

export const ApplicationSchema = z.object({
  id: z.string(),
  stage: ApplicationStageSchema,
  cvFileId: z.string().nullable(),
  skills: z.array(z.string()),
  coverLetter: z.string().nullable(),
  expectedSalary: z.number().int().nullable(),
  matchScore: z.number().int().nullable(),
  employerNote: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  appliedAt: IsoDateSchema,
  stageUpdatedAt: IsoDateSchema,
  job: ApplicationJobSchema,
  resume: ApplicationResumeSchema.nullable(),
  seeker: ApplicationSeekerSchema.optional(),
});

export type ApplicationDto = z.infer<typeof ApplicationSchema>;

export const ApplicationResponseSchema = z.object({ application: ApplicationSchema });

export const ApplicationListSchema = PaginatedSchema(ApplicationSchema);

export const JobApplicationsResponseSchema = PaginatedSchema(ApplicationSchema).extend({
  job: z.object({ id: z.string(), title: z.string(), companyName: z.string() }),
});

export const ApplyRequestSchema = z.strictObject({
  resumeId: IdSchema.optional().nullable(),
  cvFileId: IdSchema.optional().nullable(),
  skills: z.array(z.string().trim().min(1).max(80)).max(60).optional(),
  coverLetter: z.string().trim().max(5000).optional().nullable(),
  expectedSalary: z.number().int().min(0).max(1_000_000).optional().nullable(),
});

export const MyApplicationsQuerySchema = PaginationQuerySchema.extend({
  stage: ApplicationStageSchema.optional(),
});

export const JobApplicationsQuerySchema = PaginationQuerySchema.extend({
  stage: ApplicationStageSchema.optional(),
  q: z.string().trim().max(200).optional(),
});

export const ApplicationStageRequestSchema = z.strictObject({
  stage: ApplicationStageSchema,
  employerNote: z.string().trim().max(5000).optional().nullable(),
  rejectionReason: z.string().trim().max(1000).optional().nullable(),
});
