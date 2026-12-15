import { z } from 'zod';

import { ApplicationStageSchema, PipelineStageSchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationMetaSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
export const AtsCandidateSchema = z.object({
  id: z.string(),
  stage: ApplicationStageSchema,
  score: z.number().int().nullable(),
  tag: z.string().nullable(),
  note: z.string().nullable(),
  selectedAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
  jobId: z.string().nullable(),
  jobTitle: z.string().nullable(),
  employerId: z.string(),
  companyName: z.string(),
  resume: z.object({
    id: z.string(),
    headline: z.string(),
    applicantName: z.string(),
    photoUrl: z.string().nullable(),
    category: z.string(),
    location: z.string(),
  }),
});

export type AtsCandidateDto = z.infer<typeof AtsCandidateSchema>;

export const AtsCandidateResponseSchema = z.object({ candidate: AtsCandidateSchema });

export const AtsCandidateListSchema = PaginatedSchema(AtsCandidateSchema).extend({
  meta: PaginationMetaSchema.extend({
    stageCounts: z.record(ApplicationStageSchema, z.number().int()),
    pipeline: z.array(PipelineStageSchema),
  }),
});

export const AtsCandidateListQuerySchema = PaginationQuerySchema.extend({
  stage: ApplicationStageSchema.optional(),
  jobId: IdSchema.optional(),
  resumeId: IdSchema.optional(),
  employerId: IdSchema.optional(),
  q: z.string().trim().max(200).optional(),
});

export const CreateAtsCandidateRequestSchema = z.strictObject({
  resumeId: IdSchema,
  jobId: IdSchema.nullable().optional(),
  stage: ApplicationStageSchema.default('APPLIED'),
  score: z.number().int().min(0).max(100).nullable().optional(),
  tag: z.string().trim().max(80).nullable().optional(),
  note: z.string().trim().max(5000).nullable().optional(),
});

export const UpdateAtsCandidateRequestSchema = z.strictObject({
  stage: ApplicationStageSchema.optional(),
  score: z.number().int().min(0).max(100).nullable().optional(),
  tag: z.string().trim().max(80).nullable().optional(),
  note: z.string().trim().max(5000).nullable().optional(),
  jobId: IdSchema.nullable().optional(),
});
