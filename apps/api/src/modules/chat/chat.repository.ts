import type { ChatMessage, ChatThread, DatabaseClient, Prisma, User } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type ChatThreadEntity = ChatThread;
export type ChatThreadUpdateInput = Prisma.ChatThreadUpdateInput;

export const chatThreadInclude = {
  seeker: { select: { id: true, name: true } },
} satisfies Prisma.ChatThreadInclude;

export type ChatThreadRecord = ChatThread & {
  seeker: Pick<User, 'id' | 'name'>;
};

export interface ChatThreadListFilters {
  role: 'SEEKER' | 'EMPLOYER' | 'ADMIN';
  userId: string;
  q?: string;
}

export function createChatRepository(db: DatabaseClient) {
  function threadWhere(filters: ChatThreadListFilters): Prisma.ChatThreadWhereInput {
    return {
      ...(filters.role === 'SEEKER'
        ? { seekerId: filters.userId }
        : filters.role === 'EMPLOYER'
          ? { employerId: filters.userId }
          : {}),
      ...(filters.q
        ? {
            OR: [
              { resumeHeadline: { contains: filters.q, mode: 'insensitive' } },
              { companyName: { contains: filters.q, mode: 'insensitive' } },
              { contactName: { contains: filters.q, mode: 'insensitive' } },
              { seeker: { name: { contains: filters.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
  }

  return {
    async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
      return db.$transaction(fn);
    },

    async findThreadById(id: string, tx?: Prisma.TransactionClient): Promise<ChatThreadRecord | null> {
      return (tx ?? db).chatThread.findUnique({ where: { id }, include: chatThreadInclude });
    },

    async findThreadByEmployerResume(
      employerId: string,
      resumeId: string,
      tx?: Prisma.TransactionClient,
    ): Promise<ChatThreadRecord | null> {
      return (tx ?? db).chatThread.findUnique({
        where: { employerId_resumeId: { employerId, resumeId } },
        include: chatThreadInclude,
      });
    },

    async createThread(
      data: Prisma.ChatThreadUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<ChatThreadRecord> {
      return (tx ?? db).chatThread.create({ data, include: chatThreadInclude });
    },

    async updateThread(
      id: string,
      data: Prisma.ChatThreadUpdateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<ChatThreadRecord> {
      return (tx ?? db).chatThread.update({
        where: { id },
        data,
        include: chatThreadInclude,
      });
    },

    async listThreads(
      filters: ChatThreadListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; threads: ChatThreadRecord[] }> {
      const where = threadWhere(filters);
      const [total, threads] = await Promise.all([
        db.chatThread.count({ where }),
        db.chatThread.findMany({
          where,
          orderBy: [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
          skip: pagination.skip,
          take: pagination.take,
          include: chatThreadInclude,
        }),
      ]);
      return { total, threads };
    },

    async listThreadsForUnread(
      userId: string,
    ): Promise<
      Array<Pick<ChatThread, 'id' | 'seekerId' | 'employerId' | 'lastReadSeekerAt' | 'lastReadEmployerAt'>>
    > {
      return db.chatThread.findMany({
        where: { OR: [{ seekerId: userId }, { employerId: userId }] },
        select: {
          id: true,
          seekerId: true,
          employerId: true,
          lastReadSeekerAt: true,
          lastReadEmployerAt: true,
        },
      });
    },

    async listThreadsForRole(userId: string, role: 'SEEKER' | 'EMPLOYER') {
      return db.chatThread.findMany({
        where: role === 'SEEKER' ? { seekerId: userId } : { employerId: userId },
        select: {
          id: true,
          seekerId: true,
          employerId: true,
          lastReadSeekerAt: true,
          lastReadEmployerAt: true,
        },
      });
    },

    async lastMessage(threadId: string): Promise<ChatMessage | null> {
      return db.chatMessage.findFirst({
        where: { threadId },
        orderBy: { createdAt: 'desc' },
      });
    },

    async countUnread(threadId: string, userId: string, readAt: Date): Promise<number> {
      return db.chatMessage.count({
        where: { threadId, senderId: { not: userId }, createdAt: { gt: readAt } },
      });
    },

    async countMessages(threadId: string): Promise<number> {
      return db.chatMessage.count({ where: { threadId } });
    },

    async listMessages(
      threadId: string,
      pagination: Pagination,
    ): Promise<{ total: number; messages: ChatMessage[] }> {
      const [total, messages] = await Promise.all([
        db.chatMessage.count({ where: { threadId } }),
        db.chatMessage.findMany({
          where: { threadId },
          orderBy: { createdAt: 'asc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
      ]);
      return { total, messages };
    },

    async createMessage(
      data: Prisma.ChatMessageUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<ChatMessage> {
      return (tx ?? db).chatMessage.create({ data });
    },
  };
}

export type ChatRepository = ReturnType<typeof createChatRepository>;
