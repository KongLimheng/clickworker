import {
  EmployerProfileUpdateSchema,
  IdParamsSchema,
  PublicUserResponseSchema,
  SeekerProfileUpdateSchema,
  UserResponseSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { AuditService } from '../audit/audit.service.js';
import { serializeUser } from './users.serializer.js';
import type { UsersService } from './users.service.js';

export interface UsersRoutesDeps {
  users: UsersService;
  audit: AuditService;
}

export function usersRoutes({ users, audit }: UsersRoutesDeps): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/users/me',
      {
        preHandler: [app.authenticate],
        schema: { response: { 200: UserResponseSchema } },
      },
      async (request) => {
        const user = await users.getById(requireActor(request).id);
        return { user: serializeUser(user, { includePrivate: true }) };
      },
    );

    app.patch(
      '/users/me',
      {
        preHandler: [app.authenticate],
        schema: {
          body: SeekerProfileUpdateSchema.or(EmployerProfileUpdateSchema).or(
            // Admins only update their name, email or phone.
            EmployerProfileUpdateSchema.pick({ name: true, email: true, phone: true }),
          ),
          response: { 200: UserResponseSchema },
        },
      },
      async (request) => {
        const actor = requireActor(request);
        const user = await users.updateProfile(actor.id, actor.role, request.body);
        await audit.record({
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: user.id,
          metadata: { fields: Object.keys(request.body) },
          context: auditContext(request),
        });
        return { user: serializeUser(user, { includePrivate: true }) };
      },
    );

    app.get(
      '/users/:id/public',
      {
        schema: { params: IdParamsSchema, response: { 200: PublicUserResponseSchema } },
      },
      async (request) => {
        const user = await users.getPublicProfile(request.params.id);
        return { user };
      },
    );
  };
}
