import {
  BookmarkListQuerySchema,
  BookmarkListSchema,
  BookmarkStatusSchema,
  IdParamsSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { requireActor } from '../../plugins/request-context.js';
import type { BookmarksService } from './bookmarks.service.js';

export function bookmarkRoutes(bookmarks: BookmarksService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/bookmarks',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { querystring: BookmarkListQuerySchema, response: { 200: BookmarkListSchema } },
      },
      async (request) => {
        const query = request.query;
        return bookmarks.list(requireActor(request), { ...(query.q ? { q: query.q } : {}) }, query);
      },
    );

    app.post(
      '/resumes/:id/bookmark',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await bookmarks.bookmark(requireActor(request), request.params.id);
        return reply.code(204).send();
      },
    );

    app.delete(
      '/resumes/:id/bookmark',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await bookmarks.unbookmark(requireActor(request), request.params.id);
        return reply.code(204).send();
      },
    );

    app.get(
      '/resumes/:id/bookmark',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { params: IdParamsSchema, response: { 200: BookmarkStatusSchema } },
      },
      async (request) => {
        return bookmarks.status(requireActor(request), request.params.id);
      },
    );
  };
}
