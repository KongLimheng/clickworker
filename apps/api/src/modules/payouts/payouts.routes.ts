import {
  AdminPayoutListQuerySchema,
  AdminPayoutListSchema,
  AdminUpdatePayoutRequestSchema,
  EarningsResponseSchema,
  IdParamsSchema,
  PayoutListQuerySchema,
  PayoutListSchema,
  PayoutRequestResponseSchema,
  PayoutResponseSchema,
  RequestPayoutRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import { idempotencyKeyHeaderSchema } from '../../shared/validation.js';
import type { PayoutsService } from './payouts.service.js';

export function payoutRoutes(payouts: PayoutsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/payouts/earnings',
      {
        preHandler: [app.authenticate],
        schema: { response: { 200: EarningsResponseSchema } },
      },
      async (request) => {
        return payouts.getEarnings(requireActor(request));
      },
    );

    app.get(
      '/payouts/mine',
      {
        preHandler: [app.authenticate],
        schema: { querystring: PayoutListQuerySchema, response: { 200: PayoutListSchema } },
      },
      async (request) => {
        return payouts.listMine(requireActor(request), request.query, request.query);
      },
    );

    app.post(
      '/payouts',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER')],
        schema: {
          headers: idempotencyKeyHeaderSchema,
          body: RequestPayoutRequestSchema,
          response: { 201: PayoutRequestResponseSchema },
        },
      },
      async (request, reply) => {
        const result = await payouts.request(
          requireActor(request),
          request.body,
          request.headers['idempotency-key'],
          auditContext(request),
        );
        return reply.code(201).send(result);
      },
    );

    app.delete(
      '/payouts/:id',
      {
        preHandler: [app.authenticate, app.authorize('SEEKER')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await payouts.cancel(requireActor(request), request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );

    app.get(
      '/payouts/:id',
      {
        preHandler: [app.authenticate],
        schema: { params: IdParamsSchema, response: { 200: PayoutResponseSchema } },
      },
      async (request) => {
        const payout = await payouts.get(requireActor(request), request.params.id);
        return { payout };
      },
    );
  };
}

export function adminPayoutRoutes(payouts: PayoutsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/admin/payouts',
      {
        preHandler: [app.authenticate, app.authorize('ADMIN')],
        schema: { querystring: AdminPayoutListQuerySchema, response: { 200: AdminPayoutListSchema } },
      },
      async (request) => {
        return payouts.adminList(request.query);
      },
    );

    app.patch(
      '/admin/payouts/:id',
      {
        preHandler: [app.authenticate, app.authorize('ADMIN')],
        schema: {
          params: IdParamsSchema,
          body: AdminUpdatePayoutRequestSchema,
          response: { 200: PayoutResponseSchema },
        },
      },
      async (request) => {
        const payout = await payouts.adminUpdate(
          requireActor(request).id,
          request.params.id,
          request.body,
          auditContext(request),
        );
        return { payout };
      },
    );
  };
}
