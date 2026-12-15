import type { FastifyRequest } from 'fastify';

import { UnauthorizedError } from '../shared/errors.js';
import type { AuditContext } from '../shared/pagination.js';
import type { Actor } from '../shared/types.js';

/** Only the fields we are willing to persist in an audit row. */
export function auditContext(request: FastifyRequest): AuditContext {
  return {
    actorId: request.authUser?.id ?? null,
    ip: request.ip,
    userAgent: request.headers['user-agent']?.slice(0, 500) ?? null,
    requestId: request.id,
  };
}

/** Returns the authenticated actor or throws when the route was not guarded. */
export function requireActor(request: FastifyRequest): Actor {
  const user = request.authUser;
  if (!user) throw new UnauthorizedError();
  return { id: user.id, role: user.role };
}
