import type { Role } from '@repo/db';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { ForbiddenError, UnauthorizedError } from '../shared/errors.js';
import type { AppInstance } from '../types/app-instance.js';
import type { SecurityService } from './security.js';

export interface AuthUser {
  id: string;
  role: Role;
}

export interface AuthUserLookup {
  findForAuth(id: string): Promise<{ id: string; role: Role; status: 'ACTIVE' | 'SUSPENDED' } | null>;
}

export interface AuthPluginDeps {
  security: SecurityService;
  users: AuthUserLookup;
}

export function registerAuth(app: AppInstance, deps: AuthPluginDeps): void {
  const { security, users } = deps;

  async function loadAuthUser(userId: string): Promise<AuthUser | null> {
    const user = await users.findForAuth(userId);
    if (!user || user.status === 'SUSPENDED') return null;
    return { id: user.id, role: user.role };
  }

  async function authenticateRequest(request: FastifyRequest): Promise<void> {
    const token = security.extractBearerToken(request.headers.authorization);
    if (!token) throw new UnauthorizedError();

    const payload = await security.verifyAccessToken(token);
    const user = await loadAuthUser(payload.sub);
    if (!user) {
      throw new UnauthorizedError(
        'This account is not active. Contact the administrator.',
        'ACCOUNT_INACTIVE',
      );
    }
    request.authUser = user;
  }

  async function optionalAuthRequest(request: FastifyRequest): Promise<void> {
    const token = security.extractBearerToken(request.headers.authorization);
    if (!token) return;
    try {
      const payload = await security.verifyAccessToken(token);
      request.authUser = await loadAuthUser(payload.sub);
    } catch {
      request.authUser = null;
    }
  }

  app.decorateRequest('authUser', null);

  app.decorate('authenticate', async (request: FastifyRequest, _reply: FastifyReply) => {
    await authenticateRequest(request);
  });

  app.decorate('optionalAuth', async (request: FastifyRequest, _reply: FastifyReply) => {
    await optionalAuthRequest(request);
  });

  app.decorate(
    'authorize',
    (...roles: Role[]) =>
      async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
        if (!request.authUser) throw new UnauthorizedError();
        if (roles.length > 0 && !roles.includes(request.authUser.role)) {
          throw new ForbiddenError(
            `This action requires an active ${roles.join(' or ')} account`,
            'ROLE_REQUIRED',
          );
        }
      },
  );
}
