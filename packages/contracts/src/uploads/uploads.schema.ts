import { z } from 'zod';

import { FileKindSchema, FileVisibilitySchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
export const PublicFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  size: z.number().int().min(0),
  kind: FileKindSchema,
  url: z.string(),
});

export type PublicFileDto = z.infer<typeof PublicFileSchema>;

export const UploadSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  size: z.number().int().min(0),
  visibility: FileVisibilitySchema,
  kind: FileKindSchema,
  url: z.string(),
  createdAt: IsoDateSchema,
});

export type UploadDto = z.infer<typeof UploadSchema>;

export const UploadResponseSchema = z.object({ file: UploadSchema });

export const UploadListSchema = PaginatedSchema(UploadSchema);

export const UploadQuerySchema = z.object({
  kind: FileKindSchema.optional(),
  visibility: FileVisibilitySchema.default('PRIVATE'),
  resumeId: z.string().trim().max(64).optional(),
  generated: z.coerce.boolean().optional().default(false),
});

export const LinkFileRequestSchema = z.strictObject({
  fileId: IdSchema,
  kind: FileKindSchema.default('CV'),
  sortOrder: z.number().int().min(0).max(100).default(0),
});

export const UploadListQuerySchema = PaginationQuerySchema.extend({
  kind: FileKindSchema.optional(),
});
