import type { ChatMessageDto, ChatThreadDto } from '@repo/contracts';
import type { z } from 'zod';
import type { CreateChatThreadRequestSchema, SendChatMessageRequestSchema } from '@repo/contracts';

import { BadRequestError, ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { AuditService } from '../audit/audit.service.js';
import type { JobsService } from '../jobs/jobs.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { UsersService } from '../users/users.service.js';
import type {
  ChatRepository,
  ChatThreadEntity as ChatThread,
  ChatThreadRecord,
  ChatThreadUpdateInput,
} from './chat.repository.js';
import { serializeChatMessage, serializeChatThread } from './chat.serializer.js';

export interface ChatServiceDeps {
  repo: ChatRepository;
  resumes: ResumesService;
  purchases: PurchasesService;
  users: UsersService;
  jobs: JobsService;
  audit: AuditService;
}

type CreateThreadInput = z.infer<typeof CreateChatThreadRequestSchema>;
type SendMessageInput = z.infer<typeof SendChatMessageRequestSchema>;

type ParticipantRole = 'SEEKER' | 'EMPLOYER';

function participantRole(
  thread: Pick<ChatThread, 'seekerId' | 'employerId'>,
  userId: string,
): ParticipantRole | null {
  if (thread.seekerId === userId) return 'SEEKER';
  if (thread.employerId === userId) return 'EMPLOYER';
  return null;
}

function readFieldFor(role: ParticipantRole): 'lastReadSeekerAt' | 'lastReadEmployerAt' {
  return role === 'SEEKER' ? 'lastReadSeekerAt' : 'lastReadEmployerAt';
}

export function createChatService({ repo, resumes, purchases, users, jobs, audit }: ChatServiceDeps) {
  async function loadThreadForActor(actor: Actor, id: string): Promise<ChatThreadRecord> {
    const thread = await repo.findThreadById(id);
    if (!thread) throw new NotFoundError('Conversation not found');
    if (thread.seekerId !== actor.id && thread.employerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenError('You are not part of this conversation', 'CHAT_FORBIDDEN');
    }
    return thread;
  }

  async function preview(thread: ChatThreadRecord, userId: string): Promise<ChatThreadDto> {
    const role = participantRole(thread, userId) ?? 'SEEKER';
    const readAt = role === 'SEEKER' ? thread.lastReadSeekerAt : thread.lastReadEmployerAt;
    const [lastMessage, unreadCount] = await Promise.all([
      repo.lastMessage(thread.id),
      repo.countUnread(thread.id, userId, readAt),
    ]);
    return serializeChatThread(thread, lastMessage, unreadCount);
  }

  return {
    async listThreads(
      actor: Actor,
      filters: { q?: string; unreadOnly: boolean },
      page: { page: number; limit: number },
    ): Promise<{ data: ChatThreadDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const role = actor.role === 'SEEKER' ? 'SEEKER' : actor.role === 'EMPLOYER' ? 'EMPLOYER' : 'ADMIN';
      const { total, threads } = await repo.listThreads(
        { role, userId: actor.id, ...(filters.q ? { q: filters.q } : {}) },
        toPagination(page),
      );
      const data = await Promise.all(threads.map((thread) => preview(thread, actor.id)));
      const filtered = filters.unreadOnly ? data.filter((thread) => thread.unreadCount > 0) : data;
      return { data: filtered, meta: paginationMeta(total, page.page, page.limit) };
    },

    async unreadCount(actor: Actor): Promise<{ unread: number; threads: number }> {
      if (actor.role === 'ADMIN') return { unread: 0, threads: 0 };
      const role: ParticipantRole = actor.role === 'SEEKER' ? 'SEEKER' : 'EMPLOYER';
      const threads = await repo.listThreadsForRole(actor.id, role);
      const counts = await Promise.all(
        threads.map((thread) => {
          const readAt = role === 'SEEKER' ? thread.lastReadSeekerAt : thread.lastReadEmployerAt;
          return repo.countUnread(thread.id, actor.id, readAt);
        }),
      );
      return {
        unread: counts.reduce((sum, count) => sum + count, 0),
        threads: counts.filter((count) => count > 0).length,
      };
    },

    async createThread(
      actor: Actor,
      input: CreateThreadInput,
      context: AuditContext,
    ): Promise<{ thread: ChatThreadDto; created: boolean }> {
      const resume = await resumes.getRecord(input.resumeId);
      const employerId = actor.role === 'EMPLOYER' ? actor.id : input.employerId;
      if (actor.role === 'SEEKER' && resume.ownerId !== actor.id) {
        throw new ForbiddenError(
          'You can only start conversations about your own resume',
          'RESUME_OWNER_REQUIRED',
        );
      }
      if (!employerId) {
        throw new BadRequestError('Choose an employer to message', 'EMPLOYER_REQUIRED');
      }

      const employer = await users.getById(employerId);
      if (employer.role !== 'EMPLOYER' || employer.status !== 'ACTIVE') {
        throw new NotFoundError('Employer not found');
      }

      if (actor.role === 'SEEKER') {
        if (!(await purchases.hasActiveUnlock(employerId, resume.id))) {
          throw new ForbiddenError(
            'This employer has not unlocked your resume yet',
            'RESUME_LOCKED_BY_EMPLOYER',
          );
        }
      } else if (!(await purchases.hasActiveUnlock(employerId, resume.id))) {
        throw new ForbiddenError('Unlock this resume before starting a conversation', 'RESUME_LOCKED');
      }

      if (input.jobId) {
        const job = await jobs.getRecord(input.jobId);
        if (job.employerId !== employerId) {
          throw new ValidationError('That job does not belong to this employer', 'JOB_MISMATCH');
        }
      }

      const existing = await repo.findThreadByEmployerResume(employerId, resume.id);
      if (existing) {
        if (!input.message) {
          return { thread: await preview(existing, actor.id), created: false };
        }
        const now = new Date();
        const senderRole: ParticipantRole = actor.role === 'EMPLOYER' ? 'EMPLOYER' : 'SEEKER';
        await repo.transaction(async (tx) => {
          await repo.createMessage(
            {
              threadId: existing.id,
              senderId: actor.id,
              senderRole,
              text: input.message ?? '',
            },
            tx,
          );
          await repo.updateThread(existing.id, { lastMessageAt: now, [readFieldFor(senderRole)]: now }, tx);
        });
        const refreshed = await repo.findThreadById(existing.id);
        if (!refreshed) throw new NotFoundError('Conversation not found');
        return { thread: await preview(refreshed, actor.id), created: false };
      }

      const now = new Date();
      const thread = await repo.createThread({
        resumeId: resume.id,
        jobId: input.jobId ?? null,
        seekerId: resume.ownerId,
        employerId,
        resumeHeadline: resume.headline,
        companyName: employer.companyName || employer.contactName || 'Employer',
        contactName: employer.contactName,
        lastReadSeekerAt: now,
        lastReadEmployerAt: now,
      });

      if (input.message) {
        const senderRole: ParticipantRole = actor.role === 'EMPLOYER' ? 'EMPLOYER' : 'SEEKER';
        await repo.transaction(async (tx) => {
          await repo.createMessage(
            {
              threadId: thread.id,
              senderId: actor.id,
              senderRole,
              text: input.message ?? '',
            },
            tx,
          );
          await repo.updateThread(thread.id, { lastMessageAt: now, [readFieldFor(senderRole)]: now }, tx);
        });
      }

      await audit.record({
        action: 'CHAT_THREAD_STARTED',
        entityType: 'ChatThread',
        entityId: thread.id,
        metadata: { resumeId: resume.id, employerId, startedWithMessage: Boolean(input.message) },
        context,
      });

      const refreshed = await repo.findThreadById(thread.id);
      if (!refreshed) throw new NotFoundError('Conversation not found');
      return { thread: await preview(refreshed, actor.id), created: true };
    },

    async getThread(actor: Actor, id: string): Promise<ChatThreadDto> {
      const thread = await loadThreadForActor(actor, id);
      return preview(thread, actor.id);
    },

    async listMessages(
      actor: Actor,
      id: string,
      page: { page: number; limit: number },
    ): Promise<{
      data: ChatMessageDto[];
      meta: ReturnType<typeof paginationMeta>;
      thread: {
        id: string;
        resumeHeadline: string | null;
        companyName: string;
        contactName: string | null;
        seekerId: string;
        employerId: string;
      };
    }> {
      const thread = await loadThreadForActor(actor, id);
      const { total, messages } = await repo.listMessages(thread.id, toPagination(page));
      const role = participantRole(thread, actor.id) ?? 'SEEKER';
      const data: ChatThreadUpdateInput =
        role === 'SEEKER' ? { lastReadSeekerAt: new Date() } : { lastReadEmployerAt: new Date() };
      await repo.updateThread(thread.id, data);
      return {
        data: messages.map(serializeChatMessage),
        meta: paginationMeta(total, page.page, page.limit),
        thread: {
          id: thread.id,
          resumeHeadline: thread.resumeHeadline,
          companyName: thread.companyName,
          contactName: thread.contactName,
          seekerId: thread.seekerId,
          employerId: thread.employerId,
        },
      };
    },

    async sendMessage(actor: Actor, id: string, input: SendMessageInput): Promise<ChatMessageDto> {
      const thread = await loadThreadForActor(actor, id);
      const role = participantRole(thread, actor.id);
      if (!role) {
        throw new ForbiddenError('Only the job seeker and employer can reply', 'CHAT_FORBIDDEN');
      }
      const message = await repo.transaction(async (tx) => {
        const created = await repo.createMessage(
          {
            threadId: thread.id,
            senderId: actor.id,
            senderRole: role,
            text: input.text,
          },
          tx,
        );
        await repo.updateThread(
          thread.id,
          { lastMessageAt: created.createdAt, [readFieldFor(role)]: created.createdAt },
          tx,
        );
        return created;
      });
      return serializeChatMessage(message);
    },

    async markRead(actor: Actor, id: string): Promise<ChatThreadDto> {
      const thread = await loadThreadForActor(actor, id);
      const role = participantRole(thread, actor.id);
      if (!role) {
        throw new ForbiddenError('Only participants can mark a thread read', 'CHAT_FORBIDDEN');
      }
      await repo.updateThread(thread.id, {
        [readFieldFor(role)]: new Date(),
      });
      const refreshed = await repo.findThreadById(thread.id);
      if (!refreshed) throw new NotFoundError('Conversation not found');
      return preview(refreshed, actor.id);
    },
  };
}

export type ChatService = ReturnType<typeof createChatService>;
