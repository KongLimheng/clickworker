import {
  ConfirmPurchaseRequestSchema,
  IdParamsSchema,
  PurchaseListQuerySchema,
  PurchaseListSchema,
  PurchaseResumeRequestSchema,
  PurchaseResponseSchema,
  FreePurchaseResponseSchema,
  KhqrPurchaseResponseSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import { idempotencyKeyHeaderSchema } from '../../shared/validation.js';
import type { PurchasesService } from './purchases.service.js';

export function purchaseRoutes(purchases: PurchasesService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/purchases',
      {
        preHandler: [app.authenticate],
        schema: { querystring: PurchaseListQuerySchema, response: { 200: PurchaseListSchema } },
      },
      async (request) => {
        const actor = requireActor(request);
        const query = request.query;
        return purchases.list(
          actor,
          {
            ...(query.status ? { status: query.status } : {}),
            ...(query.employerId ? { employerId: query.employerId } : {}),
            ...(query.ownerId ? { ownerId: query.ownerId } : {}),
          },
          query,
        );
      },
    );

    app.get(
      '/purchases/:id',
      {
        preHandler: [app.authenticate],
        schema: { params: IdParamsSchema, response: { 200: PurchaseResponseSchema } },
      },
      async (request) => {
        const purchase = await purchases.get(requireActor(request), request.params.id);
        return { purchase: purchases.serialize(purchase) };
      },
    );

    app.post(
      '/purchases/free',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: {
          headers: idempotencyKeyHeaderSchema,
          body: PurchaseResumeRequestSchema,
          response: { 201: FreePurchaseResponseSchema },
        },
      },
      async (request, reply) => {
        const actor = requireActor(request);
        const result = await purchases.createFree(
          actor.id,
          request.body.resumeId,
          request.headers['idempotency-key'],
          auditContext(request),
        );
        return reply.code(201).send({
          purchase: result.purchase,
          freeUnlocksLeft: result.freeUnlocksLeft,
        });
      },
    );

    app.post(
      '/purchases/khqr',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: {
          headers: idempotencyKeyHeaderSchema,
          body: PurchaseResumeRequestSchema,
          response: { 201: KhqrPurchaseResponseSchema },
        },
      },
      async (request, reply) => {
        const actor = requireActor(request);
        const result = await purchases.createKhqr(
          actor.id,
          request.body.resumeId,
          request.headers['idempotency-key'],
          auditContext(request),
        );
        return reply.code(201).send({
          purchase: result.purchase,
          payment: result.payment,
          ...(result.message ? { message: result.message } : {}),
        });
      },
    );

    app.post(
      '/purchases/:id/confirm',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: {
          params: IdParamsSchema,
          body: ConfirmPurchaseRequestSchema,
          response: { 200: PurchaseResponseSchema },
        },
      },
      async (request) => {
        const actor = requireActor(request);
        const purchase = await purchases.confirm(
          actor.id,
          request.params.id,
          request.body.txnId,
          auditContext(request),
        );
        return { purchase: purchases.serialize(purchase) };
      },
    );

    app.delete(
      '/purchases/:id',
      {
        preHandler: [app.authenticate, app.authorize('EMPLOYER')],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        const actor = requireActor(request);
        await purchases.cancel(actor.id, request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );
  };
}
