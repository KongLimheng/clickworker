import { MetaSchema } from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import type { MetaService } from './meta.service.js';

export function metaRoutes(meta: MetaService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/meta', { schema: { response: { 200: MetaSchema } } }, async () => meta.get());
  };
}
