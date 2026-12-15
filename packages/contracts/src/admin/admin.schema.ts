import { z } from 'zod';

import {
  ApplicationStageSchema,
  ApprovalStatusSchema,
  JobStatusSchema,
  PayoutStatusSchema,
  PurchaseStatusSchema,
  RoleSchema,
  UserStatusSchema,
} from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
import { JobSchema } from '../jobs/jobs.schema.js';
import { PayoutSchema } from '../payouts/payouts.schema.js';
import { ApiUserSchema } from '../users/users.schema.js';
export const AdminStatsSchema = z.object({
  users: z.object({
    total: z.number().int(),
    seekers: z.number().int(),
    employers: z.number().int(),
    suspended: z.number().int(),
    admins: z.number().int(),
  }),
  jobs: z.object({
    total: z.number().int(),
    live: z.number().int(),
    expired: z.number().int(),
    drafts: z.number().int(),
  }),
  resumes: z.object({
    published: z.number().int(),
    pendingApproval: z.number().int(),
    rejected: z.number().int(),
  }),
  applications: z.object({ total: z.number().int(), hired: z.number().int() }),
  revenue: z.object({
    gross: z.number(),
    ownerShare: z.number(),
    platformShare: z.number(),
    paidPurchases: z.number().int(),
  }),
  payouts: z.object({
    pendingCount: z.number().int(),
    pendingAmount: z.number(),
    paidAmount: z.number(),
  }),
  purchases: z.object({ pendingVerification: z.number().int() }),
  stages: z.array(ApplicationStageSchema),
  generatedAt: IsoDateSchema,
});

export type AdminStats = z.infer<typeof AdminStatsSchema>;

export const AdminUserSchema = ApiUserSchema.extend({
  counts: z.object({
    jobs: z.number().int(),
    resumes: z.number().int(),
    applications: z.number().int(),
  }),
});

export type AdminUserDto = z.infer<typeof AdminUserSchema>;

export const AdminUserListSchema = PaginatedSchema(AdminUserSchema);

export const AdminJobSchema = JobSchema.extend({
  employer: z.object({
    id: z.string(),
    contactName: z.string().nullable(),
    email: z.string().nullable(),
    status: UserStatusSchema,
  }),
  applicationCount: z.number().int(),
});

export type AdminJobDto = z.infer<typeof AdminJobSchema>;

export const AdminJobListSchema = PaginatedSchema(AdminJobSchema);

export const AdminPayoutSchema = PayoutSchema.extend({
  processedBy: z.object({ id: z.string(), name: z.string().nullable() }).nullable(),
  receipt: z
    .object({
      id: z.string(),
      originalName: z.string(),
      mimeType: z.string(),
      size: z.number().int(),
    })
    .nullable(),
});

export type AdminPayoutDto = z.infer<typeof AdminPayoutSchema>;

export const AdminPayoutListSchema = PaginatedSchema(AdminPayoutSchema);

export const AdminUserListQuerySchema = PaginationQuerySchema.extend({
  role: RoleSchema.optional(),
  status: UserStatusSchema.optional(),
  q: z.string().trim().max(200).optional(),
});

export const AdminUpdateUserRequestSchema = z.strictObject({
  status: UserStatusSchema.optional(),
  role: RoleSchema.optional(),
});

export const AdminJobListQuerySchema = PaginationQuerySchema.extend({
  status: JobStatusSchema.optional(),
  q: z.string().trim().max(200).optional(),
  employerId: IdSchema.optional(),
});

export const AdminUpdateJobRequestSchema = z.strictObject({
  status: JobStatusSchema.optional(),
  expiresAt: z.coerce.date().nullable().optional(),
});

export const AdminResumeListQuerySchema = PaginationQuerySchema.extend({
  approval: ApprovalStatusSchema.optional(),
  published: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(200).optional(),
});

export const AdminApproveResumeRequestSchema = z.strictObject({
  note: z.string().trim().max(1000).optional().nullable(),
});

export const AdminRejectResumeRequestSchema = z.strictObject({
  note: z.string().trim().min(3, 'Tell the seeker what to fix').max(1000),
});

export const AdminPurchaseListQuerySchema = PaginationQuerySchema.extend({
  status: PurchaseStatusSchema.optional(),
  employerId: IdSchema.optional(),
});

export const AdminVerifyPurchaseRequestSchema = z.strictObject({
  txnId: z.string().trim().min(4).max(120).optional(),
});

export const AdminRefundPurchaseRequestSchema = z.strictObject({
  reason: z.string().trim().min(3).max(1000),
});

export const AdminPayoutListQuerySchema = PaginationQuerySchema.extend({
  status: PayoutStatusSchema.optional(),
  userId: IdSchema.optional(),
});

export const AdminUpdatePayoutRequestSchema = z.strictObject({
  status: z.enum(['APPROVED', 'PAID', 'REJECTED']).optional(),
  rejectionReason: z.string().trim().max(1000).optional().nullable(),
  receiptFileId: IdSchema.optional().nullable(),
});

export const AdminAuditListQuerySchema = PaginationQuerySchema.extend({
  action: z.string().trim().max(120).optional(),
  actorId: IdSchema.optional(),
  entityType: z.string().trim().max(80).optional(),
  entityId: z.string().trim().max(64).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
