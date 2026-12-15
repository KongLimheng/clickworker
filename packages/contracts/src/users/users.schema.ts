import { z } from 'zod';

import { BankSchema, RoleSchema, UserStatusSchema, WorkTypeSchema } from '../common/enums.schema.js';
import { IsoDateSchema, NullableIsoDateSchema } from '../common/ids.schema.js';
import { EmailSchema, PhoneSchema, UrlFieldSchema } from '../common/primitives.schema.js';
export const ApiUserSchema = z.object({
  id: z.string(),
  role: RoleSchema,
  status: UserStatusSchema,
  email: z.string().nullable(),
  phone: z.string().nullable(),
  name: z.string().nullable(),
  photoUrl: z.string().nullable(),
  telegram: z.string().nullable(),
  linkedin: z.string().nullable(),
  location: z.string().nullable(),
  headline: z.string().nullable(),
  preferredWorkType: WorkTypeSchema.nullable(),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  yearsExperience: z.number().int().nullable(),
  companyName: z.string().nullable(),
  companySlug: z.string().nullable(),
  companyLogoUrl: z.string().nullable(),
  contactName: z.string().nullable(),
  contactTitle: z.string().nullable(),
  companySector: z.string().nullable(),
  companySize: z.string().nullable(),
  companyAddress: z.string().nullable(),
  companyWebsite: z.string().nullable(),
  companyDescription: z.string().nullable(),
  freeResumeUnlocks: z.number().int().optional(),
  lastLoginAt: NullableIsoDateSchema,
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});

export type ApiUser = z.infer<typeof ApiUserSchema>;

export const UserResponseSchema = z.object({ user: ApiUserSchema });

export const PublicUserSchema = z.object({
  id: z.string(),
  role: RoleSchema,
  companyName: z.string().nullable(),
  companySlug: z.string().nullable(),
});

export const PublicUserResponseSchema = z.object({ user: PublicUserSchema });

export const SeekerProfileUpdateSchema = z.strictObject({
  name: z.string().trim().min(2).max(120).optional(),
  email: EmailSchema.optional(),
  phone: PhoneSchema.optional(),
  photoUrl: UrlFieldSchema,
  telegram: z.string().trim().max(120).nullable().optional(),
  linkedin: z.url().max(500).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  headline: z.string().trim().max(160).nullable().optional(),
  preferredWorkType: WorkTypeSchema.nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(60).optional(),
  languages: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  yearsExperience: z.number().int().min(0).max(60).nullable().optional(),
  bankName: BankSchema.nullable().optional(),
  bankAccountName: z.string().trim().max(120).nullable().optional(),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^[0-9 -]{5,30}$/, 'Use 5–30 digits, spaces or dashes')
    .nullable()
    .optional(),
  bankKhqrUrl: UrlFieldSchema,
});

export const EmployerProfileUpdateSchema = z.strictObject({
  name: z.string().trim().min(2).max(120).optional(),
  email: EmailSchema.optional(),
  phone: PhoneSchema.optional(),
  companyName: z.string().trim().min(2).max(160).optional(),
  companyLogoUrl: UrlFieldSchema,
  contactName: z.string().trim().min(2).max(120).optional(),
  contactTitle: z.string().trim().max(120).nullable().optional(),
  companySector: z.string().trim().max(120).nullable().optional(),
  companySize: z.string().trim().max(50).nullable().optional(),
  companyAddress: z.string().trim().max(300).nullable().optional(),
  companyWebsite: z.url().max(500).nullable().optional(),
  companyDescription: z.string().trim().max(5000).nullable().optional(),
});

export const AdminProfileUpdateSchema = z.strictObject({
  name: z.string().trim().min(2).max(120).optional(),
  email: EmailSchema.optional(),
  phone: PhoneSchema.optional(),
});
