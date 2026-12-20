import { z } from 'zod';

import {
  ApprovalStatusSchema,
  ResumeStatusSchema,
  SalaryPeriodSchema,
  WorkTypeSchema,
} from '../common/enums.schema.js';
import { IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
import { EmailSchema, PhoneSchema, UrlFieldSchema } from '../common/primitives.schema.js';
import { SalarySchema } from '../jobs/jobs.schema.js';
import { PublicFileSchema } from '../uploads/uploads.schema.js';
export const ResumeExperienceSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  period: z.string().nullable(),
  location: z.string().nullable(),
  duties: z.array(z.string()),
  wins: z.array(z.string()),
});

export type ResumeExperienceDto = z.infer<typeof ResumeExperienceSchema>;

export const ResumeEducationSchema = z.object({
  id: z.string(),
  degree: z.string(),
  institution: z.string(),
  year: z.string().nullable(),
});

export type ResumeEducationDto = z.infer<typeof ResumeEducationSchema>;

export const ResumeCertificationSchema = z.object({
  id: z.string(),
  program: z.string(),
  issuer: z.string(),
  year: z.string().nullable(),
});

export type ResumeCertificationDto = z.infer<typeof ResumeCertificationSchema>;

export const ResumeReferenceSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
});

export type ResumeReferenceDto = z.infer<typeof ResumeReferenceSchema>;

export const ResumeContactSchema = z.object({
  phone: z.string().nullable(),
  email: z.string().nullable(),
  telegram: z.string().nullable(),
  linkedin: z.string().nullable(),
});

export type ResumeContactDto = z.infer<typeof ResumeContactSchema>;

export const ResumePricePartSchema = z.object({
  label: z.string(),
  amount: z.number(),
});

export const ResumeSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  applicantName: z.string(),
  photoUrl: z.string().nullable(),
  headline: z.string(),
  khmerHeadline: z.string().nullable(),
  category: z.string(),
  workType: WorkTypeSchema,
  salary: SalarySchema,
  location: z.string(),
  provinces: z.array(z.string()),
  coverUrl: z.string().nullable(),
  yearsExperience: z.number().int(),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  summary: z.string(),
  background: z.string().nullable(),
  highlights: z.array(z.string()),
  tools: z.string().nullable(),
  availability: z.string().nullable(),
  status: ResumeStatusSchema,
  published: z.boolean(),
  approval: ApprovalStatusSchema.optional(),
  reviewNote: z.string().nullable().optional(),
  experience: z.array(ResumeExperienceSchema),
  education: z.array(ResumeEducationSchema),
  certifications: z.array(ResumeCertificationSchema),
  references: z.array(ResumeReferenceSchema),
  attachmentCount: z.number().int().min(0),
  attachments: z.array(PublicFileSchema).optional(),
  contactLocked: z.boolean(),
  contact: ResumeContactSchema.optional(),
  price: z.number(),
  priceBreakdown: z.array(ResumePricePartSchema).optional(),
  freeUnlocksLeft: z.number().int().optional(),
  hasPurchased: z.boolean().optional(),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});

export type ResumeDto = z.infer<typeof ResumeSchema>;

export const ResumeResponseSchema = z.object({ resume: ResumeSchema });

export const ResumeListSchema = PaginatedSchema(ResumeSchema);

export const ResumeWithCompletenessSchema = z.object({
  resume: ResumeSchema,
  completeness: z.object({
    pct: z.number().int(),
    filled: z.number().int(),
    total: z.number().int(),
    missing: z.array(z.string()),
  }),
});

export const ResumeQuoteSchema = z.object({
  total: z.number(),
  priceCents: z.number().int().nonnegative(),
  breakdown: z.array(ResumePricePartSchema),
  freeUnlocksLeft: z.number().int(),
  hasPurchased: z.boolean(),
  pendingPayment: z.boolean(),
});

export type ResumeQuote = z.infer<typeof ResumeQuoteSchema>;

export const ResumeQuoteResponseSchema = z.object({ quote: ResumeQuoteSchema });

const ExperienceRequestSchema = z.strictObject({
  title: z.string().trim().min(1).max(160),
  company: z.string().trim().min(1).max(160),
  period: z.string().trim().max(80).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  duties: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
  wins: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
});

const EducationRequestSchema = z.strictObject({
  degree: z.string().trim().min(1).max(160),
  institution: z.string().trim().min(1).max(160),
  year: z.string().trim().max(20).nullable().optional(),
});

const CertificationRequestSchema = z.strictObject({
  program: z.string().trim().min(1).max(160),
  issuer: z.string().trim().min(1).max(160),
  year: z.string().trim().max(20).nullable().optional(),
});

const ReferenceRequestSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  position: z.string().trim().max(160).nullable().optional(),
  phone: PhoneSchema.nullable().optional(),
  email: EmailSchema.nullable().optional(),
});

export const ProvincesSchema = z.array(z.string().trim().min(1).max(80)).max(25);

const resumeFields = {
  applicantName: z.string().trim().min(2).max(120).optional(),
  photoUrl: UrlFieldSchema,
  headline: z.string().trim().min(3).max(160),
  khmerHeadline: z.string().trim().max(200).nullable().optional(),
  category: z.string().trim().min(2).max(120),
  workType: WorkTypeSchema,
  salaryMin: z.number().int().min(0).max(1_000_000).nullable().optional(),
  salaryMax: z.number().int().min(0).max(1_000_000).nullable().optional(),
  salaryPeriod: SalaryPeriodSchema.default('MONTH'),
  salaryNegotiable: z.boolean().default(false),
  location: z.string().trim().min(2).max(120),
  provinces: ProvincesSchema.default([]),
  coverUrl: UrlFieldSchema,
  yearsExperience: z.number().int().min(0).max(60).default(0),
  skills: z.array(z.string().trim().min(1).max(80)).max(60).default([]),
  languages: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  summary: z.string().trim().max(5000).default(''),
  background: z.string().trim().max(10_000).nullable().optional(),
  highlights: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
  tools: z.string().trim().max(2000).nullable().optional(),
  availability: z.string().trim().max(200).nullable().optional(),
  phone: PhoneSchema.nullable().optional(),
  email: EmailSchema.nullable().optional(),
  telegram: z.string().trim().max(120).nullable().optional(),
  linkedin: z.url().max(500).nullable().optional(),
  experiences: z.array(ExperienceRequestSchema).max(20).default([]),
  education: z.array(EducationRequestSchema).max(10).default([]),
  certifications: z.array(CertificationRequestSchema).max(20).default([]),
  references: z.array(ReferenceRequestSchema).max(10).default([]),
};

export const CreateResumeRequestSchema = z
  .strictObject({ ...resumeFields, submit: z.boolean().default(false) })
  .superRefine((data, ctx) => {
    if (data.salaryMin != null && data.salaryMax != null && data.salaryMin > data.salaryMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['salaryMax'],
        message: 'Maximum salary must be at least the minimum',
      });
    }
  });

export const UpdateResumeRequestSchema = z
  .strictObject({
    applicantName: resumeFields.applicantName,
    photoUrl: resumeFields.photoUrl,
    headline: resumeFields.headline.optional(),
    khmerHeadline: resumeFields.khmerHeadline,
    category: resumeFields.category.optional(),
    workType: resumeFields.workType.optional(),
    salaryMin: resumeFields.salaryMin,
    salaryMax: resumeFields.salaryMax,
    salaryPeriod: SalaryPeriodSchema.optional(),
    salaryNegotiable: z.boolean().optional(),
    location: resumeFields.location.optional(),
    provinces: ProvincesSchema.optional(),
    coverUrl: resumeFields.coverUrl,
    yearsExperience: z.number().int().min(0).max(60).optional(),
    skills: z.array(z.string().trim().min(1).max(80)).max(60).optional(),
    languages: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    summary: z.string().trim().max(5000).optional(),
    background: resumeFields.background,
    highlights: z.array(z.string().trim().min(1).max(500)).max(20).optional(),
    tools: resumeFields.tools,
    availability: resumeFields.availability,
    phone: resumeFields.phone,
    email: resumeFields.email,
    telegram: resumeFields.telegram,
    linkedin: resumeFields.linkedin,
    experiences: z.array(ExperienceRequestSchema).max(20).optional(),
    education: z.array(EducationRequestSchema).max(10).optional(),
    certifications: z.array(CertificationRequestSchema).max(20).optional(),
    references: z.array(ReferenceRequestSchema).max(10).optional(),
    submit: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.salaryMin != null && data.salaryMax != null && data.salaryMin > data.salaryMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['salaryMax'],
        message: 'Maximum salary must be at least the minimum',
      });
    }
  });

export const ResumeListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  workType: WorkTypeSchema.optional(),
  location: z.string().trim().max(120).optional(),
  minSalary: z.coerce.number().int().min(0).optional(),
  maxSalary: z.coerce.number().int().min(0).optional(),
  minExperience: z.coerce.number().int().min(0).max(60).optional(),
  sort: z.enum(['newest', 'salary', 'experience']).default('newest'),
});

export const MyResumesQuerySchema = PaginationQuerySchema.extend({
  status: ResumeStatusSchema.optional(),
  approval: ApprovalStatusSchema.optional(),
});
