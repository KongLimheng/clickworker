import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import type { HealthService } from './health.service.js';
import { livenessResponseSchema, readinessResponseSchema } from './health.schemas.js';

export function healthRoutes(health: HealthService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/healthz',
      { logLevel: 'warn', schema: { response: { 200: livenessResponseSchema } } },
      async () => health.liveness(),
    );

    app.get(
      '/readyz',
      {
        logLevel: 'warn',
        schema: { response: { 200: readinessResponseSchema, 503: readinessResponseSchema } },
      },
      async (_request, reply) => {
        const result = await health.readiness();
        return reply.code(result.status === 'ok' ? 200 : 503).send(result);
      },
    );
  };
}
