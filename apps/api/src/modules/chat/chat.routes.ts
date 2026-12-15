import {
  ChatMessageListSchema,
  ChatMessageResponseSchema,
  ChatThreadListQuerySchema,
  ChatThreadListSchema,
  ChatThreadResponseSchema,
  ChatUnreadSchema,
  CreateChatThreadRequestSchema,
  IdParamsSchema,
  PaginationQuerySchema,
  SendChatMessageRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { ChatService } from './chat.service.js';

export function chatRoutes(chat: ChatService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/chat/threads',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER', 'EMPLOYER', 'ADMIN')],
        schema: { querystring: ChatThreadListQuerySchema, response: { 200: ChatThreadListSchema } },
      },
      async (request) => {
        const query = request.query;
        return chat.listThreads(
          requireActor(request),
          { ...(query.q ? { q: query.q } : {}), unreadOnly: query.unreadOnly },
          query,
        );
      },
    );

    app.get(
      '/chat/unread-count',
      {
        preHandler: [app.authenticate],
        schema: { response: { 200: ChatUnreadSchema } },
      },
      async (request) => {
        return chat.unreadCount(requireActor(request));
      },
    );

    app.post(
      '/chat/threads',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER', 'EMPLOYER')],
        schema: {
          body: CreateChatThreadRequestSchema,
          response: { 200: ChatThreadResponseSchema, 201: ChatThreadResponseSchema },
        },
      },
      async (request, reply) => {
        const result = await chat.createThread(requireActor(request), request.body, auditContext(request));
        return reply.code(result.created ? 201 : 200).send({ thread: result.thread });
      },
    );

    app.get(
      '/chat/threads/:id',
      {
        preHandler: [app.authenticate],
        schema: { params: IdParamsSchema, response: { 200: ChatThreadResponseSchema } },
      },
      async (request) => {
        const thread = await chat.getThread(requireActor(request), request.params.id);
        return { thread };
      },
    );

    app.get(
      '/chat/threads/:id/messages',
      {
        preHandler: [app.authenticate],
        schema: {
          params: IdParamsSchema,
          querystring: PaginationQuerySchema,
          response: { 200: ChatMessageListSchema },
        },
      },
      async (request) => {
        return chat.listMessages(requireActor(request), request.params.id, request.query);
      },
    );

    app.post(
      '/chat/threads/:id/messages',
      {
        preHandler: [app.authenticate],
        schema: {
          params: IdParamsSchema,
          body: SendChatMessageRequestSchema,
          response: { 201: ChatMessageResponseSchema },
        },
      },
      async (request, reply) => {
        const message = await chat.sendMessage(requireActor(request), request.params.id, request.body);
        return reply.code(201).send({ message });
      },
    );

    app.post(
      '/chat/threads/:id/read',
      {
        preHandler: [app.authenticate],
        schema: { params: IdParamsSchema, response: { 200: ChatThreadResponseSchema } },
      },
      async (request) => {
        const thread = await chat.markRead(requireActor(request), request.params.id);
        return { thread };
      },
    );
  };
}
