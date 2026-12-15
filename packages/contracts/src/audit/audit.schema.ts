import { z } from 'zod';

import { RoleSchema } from '../common/enums.schema.js';
import { IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema } from '../common/pagination.schema.js';
export const AuditLogSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  action: z.string(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  metadata: z.unknown().nullable(),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  requestId: z.string().nullable(),
  createdAt: IsoDateSchema,
  actor: z
    .object({
      id: z.string(),
      name: z.string().nullable(),
      email: z.string().nullable(),
      role: RoleSchema,
    })
    .nullable()
    .optional(),
});

export type AuditLogDto = z.infer<typeof AuditLogSchema>;

export const AuditLogListSchema = PaginatedSchema(AuditLogSchema);
