import {
  CreateJobRequestSchema,
  IdParamsSchema,
  JobListQuerySchema,
  JobListSchema,
  JobResponseSchema,
  MyJobsQuerySchema,
  PaginationQuerySchema,
  UpdateJobRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { JobsService } from './jobs.service.js';

export function jobRoutes(jobs: JobsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/jobs',
      {
        preHandler: [app.optionalAuth],
        schema: { querystring: JobListQuerySchema, response: { 200: JobListSchema } },
      },
      async (request) => {
        return jobs.list(request.query, request.authUser, request.query);
      },
    );

    app.get(
      '/jobs/saved',
      {
        preHandler: [app.authenticate],
        schema: { querystring: PaginationQuerySchema, response: { 200: JobListSchema } },
      },
      async (request) => {
        return jobs.listSaved(requireActor(request), request.query);
      },
    );

    app.get(
      '/jobs/mine',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { querystring: MyJobsQuerySchema, response: { 200: JobListSchema } },
      },
      async (request) => {
        return jobs.listMine(requireActor(request).id, request.query, request.query);
      },
    );

    app.get(
      '/jobs/:id',
      {
        preHandler: [app.optionalAuth],
        schema: { params: IdParamsSchema, response: { 200: JobResponseSchema } },
      },
      async (request) => {
        const job = await jobs.get(request.params.id, request.authUser);
        return { job };
      },
    );

    app.post(
      '/jobs',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { body: CreateJobRequestSchema, response: { 201: JobResponseSchema } },
      },
      async (request, reply) => {
        const actor = requireActor(request);
        const job = await jobs.create(actor.id, request.body);
        await jobs.recordAudit('JOB_CREATED', job.id, auditContext(request), { status: job.status });
        return reply.code(201).send({ job: jobs.serialize(job) });
      },
    );

    app.patch(
      '/jobs/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: {
          params: IdParamsSchema,
          body: UpdateJobRequestSchema,
          response: { 200: JobResponseSchema },
        },
      },
      async (request) => {
        const job = await jobs.update(requireActor(request), request.params.id, request.body);
        await jobs.recordAudit('JOB_UPDATED', job.id, auditContext(request), {
          fields: Object.keys(request.body),
        });
        return { job: jobs.serialize(job) };
      },
    );

    app.delete(
      '/jobs/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await jobs.close(requireActor(request), request.params.id);
        await jobs.recordAudit('JOB_CLOSED', request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );

    app.post(
      '/jobs/:id/publish',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { params: IdParamsSchema, response: { 200: JobResponseSchema } },
      },
      async (request) => {
        const job = await jobs.publish(requireActor(request), request.params.id);
        await jobs.recordAudit('JOB_PUBLISHED', job.id, auditContext(request));
        return { job: jobs.serialize(job) };
      },
    );

    app.post(
      '/jobs/:id/unpublish',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { params: IdParamsSchema, response: { 200: JobResponseSchema } },
      },
      async (request) => {
        const job = await jobs.unpublish(requireActor(request), request.params.id);
        await jobs.recordAudit('JOB_UNPUBLISHED', job.id, auditContext(request));
        return { job: jobs.serialize(job) };
      },
    );

    app.post(
      '/jobs/:id/renew',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER', 'ADMIN')],
        schema: { params: IdParamsSchema, response: { 200: JobResponseSchema } },
      },
      async (request) => {
        const job = await jobs.renew(requireActor(request), request.params.id);
        await jobs.recordAudit('JOB_RENEWED', job.id, auditContext(request));
        return { job: jobs.serialize(job) };
      },
    );

    app.post(
      '/jobs/:id/save',
      { preHandler: [app.authenticate], schema: { params: IdParamsSchema } },
      async (request, reply) => {
        await jobs.save(requireActor(request).id, request.params.id);
        return reply.code(204).send();
      },
    );

    app.delete(
      '/jobs/:id/save',
      { preHandler: [app.authenticate], schema: { params: IdParamsSchema } },
      async (request, reply) => {
        await jobs.unsave(requireActor(request).id, request.params.id);
        return reply.code(204).send();
      },
    );
  };
}
