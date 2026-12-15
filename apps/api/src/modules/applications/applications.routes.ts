import {
  ApplicationListSchema,
  ApplicationResponseSchema,
  ApplicationStageRequestSchema,
  ApplyRequestSchema,
  IdParamsSchema,
  JobApplicationsQuerySchema,
  JobApplicationsResponseSchema,
  MyApplicationsQuerySchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { ApplicationsService } from './applications.service.js';

export function applicationRoutes(applications: ApplicationsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      '/jobs/:id/apply',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER')],
        schema: {
          params: IdParamsSchema,
          body: ApplyRequestSchema,
          response: { 201: ApplicationResponseSchema },
        },
      },
      async (request, reply) => {
        const application = await applications.apply(
          requireActor(request).id,
          request.params.id,
          request.body,
          auditContext(request),
        );
        return reply.code(201).send({ application });
      },
    );

    app.get(
      '/applications/mine',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER')],
        schema: {
          querystring: MyApplicationsQuerySchema,
          response: { 200: ApplicationListSchema },
        },
      },
      async (request) => {
        const query = request.query;
        return applications.listMine(
          requireActor(request).id,
          { ...(query.stage ? { stage: query.stage } : {}) },
          query,
        );
      },
    );

    app.get(
      '/applications/:id',
      {
        preHandler: [app.authenticate],
        schema: { params: IdParamsSchema, response: { 200: ApplicationResponseSchema } },
      },
      async (request) => {
        const application = await applications.get(requireActor(request), request.params.id);
        return { application };
      },
    );

    app.get(
      '/jobs/:id/applications',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: {
          params: IdParamsSchema,
          querystring: JobApplicationsQuerySchema,
          response: { 200: JobApplicationsResponseSchema },
        },
      },
      async (request) => {
        const query = request.query;
        return applications.listByJob(
          requireActor(request),
          request.params.id,
          {
            ...(query.stage ? { stage: query.stage } : {}),
            ...(query.q ? { q: query.q } : {}),
          },
          query,
        );
      },
    );

    app.patch(
      '/applications/:id/stage',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: {
          params: IdParamsSchema,
          body: ApplicationStageRequestSchema,
          response: { 200: ApplicationResponseSchema },
        },
      },
      async (request) => {
        const application = await applications.updateStage(
          requireActor(request),
          request.params.id,
          request.body,
          auditContext(request),
        );
        return { application };
      },
    );

    app.post(
      '/applications/:id/withdraw',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER')],
        schema: { params: IdParamsSchema, response: { 200: ApplicationResponseSchema } },
      },
      async (request) => {
        const application = await applications.withdraw(
          requireActor(request),
          request.params.id,
          auditContext(request),
        );
        return { application };
      },
    );
  };
}
