import {
  CreateResumeRequestSchema,
  IdParamsSchema,
  MyResumesQuerySchema,
  ResumeListQuerySchema,
  ResumeListSchema,
  ResumeQuoteResponseSchema,
  ResumeResponseSchema,
  ResumeWithCompletenessSchema,
  UpdateResumeRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { Actor } from '../../shared/types.js';
import type { ResumesService } from './resumes.service.js';

function actorOf(request: { authUser: Actor | null }): Actor | null {
  return request.authUser;
}

export function resumeRoutes(resumes: ResumesService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/resumes',
      {
        preHandler: [app.optionalAuth],
        schema: { querystring: ResumeListQuerySchema, response: { 200: ResumeListSchema } },
      },
      async (request) => {
        return resumes.listPublic(request.query, actorOf(request), request.query);
      },
    );

    app.get(
      '/resumes/mine',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER', 'ADMIN')],
        schema: { querystring: MyResumesQuerySchema, response: { 200: ResumeListSchema } },
      },
      async (request) => {
        return resumes.listMine(requireActor(request), request.query, request.query);
      },
    );

    app.get(
      '/resumes/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'SEEKER', 'ADMIN')],
        schema: { params: IdParamsSchema, response: { 200: ResumeResponseSchema } },
      },
      async (request) => {
        const resume = await resumes.get(request.params.id, requireActor(request));
        return { resume };
      },
    );

    app.get(
      '/resumes/:id/quote',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { params: IdParamsSchema, response: { 200: ResumeQuoteResponseSchema } },
      },
      async (request) => {
        const quote = await resumes.quote(request.params.id, requireActor(request));
        return { quote };
      },
    );

    app.post(
      '/resumes',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER', 'ADMIN')],
        schema: {
          body: CreateResumeRequestSchema,
          response: { 201: ResumeWithCompletenessSchema },
        },
      },
      async (request, reply) => {
        const result = await resumes.create(requireActor(request), request.body, auditContext(request));
        return reply.code(201).send(result);
      },
    );

    app.patch(
      '/resumes/:id',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER', 'ADMIN')],
        schema: {
          params: IdParamsSchema,
          body: UpdateResumeRequestSchema,
          response: { 200: ResumeResponseSchema },
        },
      },
      async (request) => {
        const result = await resumes.update(
          requireActor(request),
          request.params.id,
          request.body,
          auditContext(request),
        );
        return { resume: result.resume };
      },
    );

    app.delete(
      '/resumes/:id',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER', 'ADMIN')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await resumes.remove(requireActor(request), request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );

    app.post(
      '/resumes/:id/submit',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER')],
        schema: { params: IdParamsSchema, response: { 200: ResumeWithCompletenessSchema } },
      },
      async (request) => {
        return resumes.submit(requireActor(request), request.params.id, auditContext(request));
      },
    );
  };
}
