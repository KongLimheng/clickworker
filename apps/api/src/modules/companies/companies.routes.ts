import {
  CompanyListQuerySchema,
  CompanyListSchema,
  CompanyResponseSchema,
  CompanySlugParamsSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { paginationMeta } from '../../shared/pagination.js';
import type { UsersService } from '../users/users.service.js';

export function companyRoutes(users: UsersService): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/companies',
      {
        preHandler: [app.optionalAuth],
        schema: { querystring: CompanyListQuerySchema, response: { 200: CompanyListSchema } },
      },
      async (request) => {
        // Contact person details are only shown to signed-in users; the directory itself is public.
        const { data, total } = await users.listCompanies(request.query, {
          includeContact: Boolean(request.authUser),
        });
        return { data, meta: paginationMeta(total, request.query.page, request.query.limit) };
      },
    );

    app.get(
      '/companies/:slug',
      {
        preHandler: [app.optionalAuth],
        schema: { params: CompanySlugParamsSchema, response: { 200: CompanyResponseSchema } },
      },
      async (request) => {
        const company = await users.getCompanyBySlug(request.params.slug, {
          includeContact: Boolean(request.authUser),
        });
        return { company };
      },
    );
  };
}
