import type { ChatMessageDto, ChatThreadDto } from '@repo/contracts';
import type { ChatMessage } from '@repo/db';

import { iso } from '../../shared/serializers.js';
import type { ChatThreadRecord } from './chat.repository.js';

export function serializeChatMessage(message: ChatMessage): ChatMessageDto {
  return {
    id: message.id,
    threadId: message.threadId,
    senderId: message.senderId,
    senderRole: message.senderRole,
    text: message.text,
    createdAt: message.createdAt.toISOString(),
  };
}

export function serializeChatThread(
  thread: ChatThreadRecord,
  lastMessage: ChatMessage | null,
  unreadCount: number,
): ChatThreadDto {
  return {
    id: thread.id,
    resumeId: thread.resumeId,
    jobId: thread.jobId,
    resumeHeadline: thread.resumeHeadline,
    seekerId: thread.seekerId,
    seekerName: thread.seeker.name ?? 'Job Seeker',
    employerId: thread.employerId,
    companyName: thread.companyName,
    contactName: thread.contactName,
    lastMessageAt: iso(thread.lastMessageAt),
    unreadCount,
    lastMessage: lastMessage ? serializeChatMessage(lastMessage) : null,
    createdAt: thread.createdAt.toISOString(),
  };
}
