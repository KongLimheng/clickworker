import { z } from 'zod';

import { ChatSenderRoleSchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema, NullableIsoDateSchema } from '../common/ids.schema.js';
import { PaginatedSchema, PaginationQuerySchema } from '../common/pagination.schema.js';
export const ChatMessageSchema = z.object({
  id: z.string(),
  threadId: z.string(),
  senderId: z.string(),
  senderRole: ChatSenderRoleSchema,
  text: z.string(),
  createdAt: IsoDateSchema,
});

export type ChatMessageDto = z.infer<typeof ChatMessageSchema>;

export const ChatThreadSchema = z.object({
  id: z.string(),
  resumeId: z.string().nullable(),
  jobId: z.string().nullable(),
  resumeHeadline: z.string().nullable(),
  seekerId: z.string(),
  seekerName: z.string(),
  employerId: z.string(),
  companyName: z.string(),
  contactName: z.string().nullable(),
  lastMessageAt: NullableIsoDateSchema,
  unreadCount: z.number().int().min(0),
  lastMessage: ChatMessageSchema.nullable(),
  createdAt: IsoDateSchema,
});

export type ChatThreadDto = z.infer<typeof ChatThreadSchema>;

export const ChatThreadResponseSchema = z.object({ thread: ChatThreadSchema });

export const ChatThreadListSchema = PaginatedSchema(ChatThreadSchema);

export const ChatMessageResponseSchema = z.object({ message: ChatMessageSchema });

export const ChatMessageListSchema = PaginatedSchema(ChatMessageSchema).extend({
  thread: z.object({
    id: z.string(),
    resumeHeadline: z.string().nullable(),
    companyName: z.string(),
    contactName: z.string().nullable(),
    seekerId: z.string(),
    employerId: z.string(),
  }),
});

export const ChatUnreadSchema = z.object({
  unread: z.number().int().min(0),
  threads: z.number().int().min(0),
});

export const ChatThreadListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  unreadOnly: z.coerce.boolean().default(false),
});

export const CreateChatThreadRequestSchema = z.strictObject({
  resumeId: IdSchema,
  employerId: IdSchema.optional(),
  jobId: IdSchema.nullable().optional(),
  message: z.string().trim().min(1).max(4000).optional(),
});

export const SendChatMessageRequestSchema = z.strictObject({
  text: z.string().trim().min(1, 'Type a message first').max(4000),
});
