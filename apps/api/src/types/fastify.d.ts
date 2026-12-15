import type { AppConfig } from '@repo/config';
import type { DatabaseClient } from '@repo/db';
import type { Cache, Redis } from '@repo/redis';
import type { UserRole } from '@repo/contracts';

import type { AuthUser } from '../plugins/auth.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: AuthUser | null;
  }

  interface FastifyInstance {
    db: DatabaseClient;
    redis: Redis;
    cache: Cache;
    config: AppConfig;
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    optionalAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authorize: (...roles: UserRole[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
