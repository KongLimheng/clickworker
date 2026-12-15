import {
  AtsCandidateListQuerySchema,
  AtsCandidateListSchema,
  AtsCandidateResponseSchema,
  CreateAtsCandidateRequestSchema,
  IdParamsSchema,
  UpdateAtsCandidateRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { AtsService } from './ats.service.js';

export function atsRoutes(ats: AtsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/ats/candidates',
      {
        preHandler: [app.authenticate],
        schema: { querystring: AtsCandidateListQuerySchema, response: { 200: AtsCandidateListSchema } },
      },
      async (request) => {
        const actor = requireActor(request);
        const query = request.query;
        return ats.list(
          actor,
          {
            ...(query.stage ? { stage: query.stage } : {}),
            ...(query.jobId ? { jobId: query.jobId } : {}),
            ...(query.resumeId ? { resumeId: query.resumeId } : {}),
            ...(query.employerId ? { employerId: query.employerId } : {}),
            ...(query.q ? { q: query.q } : {}),
          },
          query,
        );
      },
    );

    app.post(
      '/ats/candidates',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { body: CreateAtsCandidateRequestSchema, response: { 201: AtsCandidateResponseSchema } },
      },
      async (request, reply) => {
        const candidate = await ats.create(requireActor(request), request.body, auditContext(request));
        return reply.code(201).send({ candidate });
      },
    );

    app.patch(
      '/ats/candidates/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: {
          params: IdParamsSchema,
          body: UpdateAtsCandidateRequestSchema,
          response: { 200: AtsCandidateResponseSchema },
        },
      },
      async (request) => {
        const candidate = await ats.update(
          requireActor(request),
          request.params.id,
          request.body,
          auditContext(request),
        );
        return { candidate };
      },
    );

    app.delete(
      '/ats/candidates/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await ats.remove(requireActor(request), request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );
  };
}
