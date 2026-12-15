import { z } from 'zod';

import { IsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
import { ResumeQuoteSchema, ResumeSchema } from '../resumes/resumes.schema.js';
export const BookmarkedResumeSchema = ResumeSchema.extend({
  bookmarkedAt: IsoDateSchema,
});

export const BookmarkListSchema = PaginatedSchema(BookmarkedResumeSchema);

export const BookmarkStatusSchema = z.object({
  bookmarked: z.boolean(),
  unlocked: z.boolean(),
  quote: ResumeQuoteSchema,
});

export const BookmarkListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
});
