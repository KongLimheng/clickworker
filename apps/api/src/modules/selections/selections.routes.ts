import {
  CreateSelectionRequestSchema,
  IdParamsSchema,
  SelectionListSchema,
  SelectionResponseSchema,
  UpdateSelectionRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { SelectionsService } from './selections.service.js';

export function selectionRoutes(selections: SelectionsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/selections',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { response: { 200: SelectionListSchema } },
      },
      async (request) => selections.list(requireActor(request)),
    );

    app.post(
      '/selections',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { body: CreateSelectionRequestSchema, response: { 201: SelectionResponseSchema } },
      },
      async (request, reply) => {
        const selection = await selections.create(
          requireActor(request),
          request.body.resumeId,
          auditContext(request),
        );
        return reply.code(201).send({ selection });
      },
    );

    app.patch(
      '/selections/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: {
          params: IdParamsSchema,
          body: UpdateSelectionRequestSchema,
          response: { 200: SelectionResponseSchema },
        },
      },
      async (request) => {
        const selection = await selections.update(
          requireActor(request),
          request.params.id,
          request.body.status,
          auditContext(request),
        );
        return { selection };
      },
    );

    app.delete(
      '/selections/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await selections.remove(requireActor(request), request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );
  };
}
