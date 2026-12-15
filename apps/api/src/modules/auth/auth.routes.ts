import {
  AuthResponseSchema,
  ChangePasswordRequestSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  UserResponseSchema,
} from '@repo/contracts';
import type { AppConfig } from '@repo/config';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { SecurityService } from '../../plugins/security.js';
import { serializeUser } from '../users/users.serializer.js';
import type { AuthService } from './auth.service.js';

export interface AuthRoutesDeps {
  auth: AuthService;
  security: SecurityService;
  config: AppConfig;
}

export function authRoutes(deps: AuthRoutesDeps): FastifyPluginAsyncZod {
  const { auth, security, config } = deps;

  return async (app) => {
    const rateLimit = {
      max: config.AUTH_RATE_LIMIT_MAX,
      timeWindow: '1 minute',
    } as const;

    function sessionResponse(session: Awaited<ReturnType<AuthService['login']>>) {
      return {
        user: serializeUser(session.user, { includePrivate: true }),
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
      };
    }

    app.post(
      '/auth/register',
      {
        config: { rateLimit },
        schema: {
          body: RegisterRequestSchema,
          response: { 201: AuthResponseSchema },
        },
      },
      async (request, reply) => {
        const session = await auth.register(request.body, {
          ...auditContext(request),
          actorId: request.authUser?.id ?? null,
        });
        security.setRefreshCookie(reply, session.rawRefreshToken);
        return reply.code(201).send(sessionResponse(session));
      },
    );

    app.post(
      '/auth/login',
      {
        config: { rateLimit },
        schema: {
          body: LoginRequestSchema,
          response: { 200: AuthResponseSchema },
        },
      },
      async (request, reply) => {
        const session = await auth.login(request.body, auditContext(request));
        security.setRefreshCookie(reply, session.rawRefreshToken);
        return reply.send(sessionResponse(session));
      },
    );

    app.post(
      '/auth/refresh',
      {
        config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
        schema: { response: { 200: AuthResponseSchema } },
      },
      async (request, reply) => {
        try {
          const session = await auth.refresh(request.cookies[config.COOKIE_NAME], auditContext(request));
          security.setRefreshCookie(reply, session.rawRefreshToken);
          return reply.send(sessionResponse(session));
        } catch (error) {
          security.clearRefreshCookie(reply);
          throw error;
        }
      },
    );

    app.post('/auth/logout', { preHandler: [app.optionalAuth] }, async (request, reply) => {
      await auth.logout(request.cookies[config.COOKIE_NAME], auditContext(request));
      security.clearRefreshCookie(reply);
      return reply.code(204).send();
    });

    app.get(
      '/auth/me',
      {
        preHandler: [app.authenticate],
        schema: { response: { 200: UserResponseSchema } },
      },
      async (request) => {
        const user = await auth.me(requireActor(request).id);
        return { user: serializeUser(user, { includePrivate: true }) };
      },
    );

    app.post(
      '/auth/change-password',
      {
        preHandler: [app.authenticate],
        schema: { body: ChangePasswordRequestSchema },
      },
      async (request, reply) => {
        await auth.changePassword(requireActor(request).id, request.body, auditContext(request));
        security.clearRefreshCookie(reply);
        return reply.code(204).send();
      },
    );
  };
}
