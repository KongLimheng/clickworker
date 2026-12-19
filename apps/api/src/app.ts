import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import Fastify, { type FastifyBaseLogger } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { loadConfig, type AppConfig } from '@repo/config';
import { createPrisma } from '@repo/db';
import { createLogger, type Logger } from '@repo/logger';
import { createCache, createRedis } from '@repo/redis';

import { createServices } from './container.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { applicationRoutes } from './modules/applications/applications.routes.js';
import { atsRoutes } from './modules/ats/ats.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { bookmarkRoutes } from './modules/bookmarks/bookmarks.routes.js';
import { chatRoutes } from './modules/chat/chat.routes.js';
import { companyRoutes } from './modules/companies/companies.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { jobRoutes } from './modules/jobs/jobs.routes.js';
import { metaRoutes } from './modules/meta/meta.routes.js';
import { adminPayoutRoutes, payoutRoutes } from './modules/payouts/payouts.routes.js';
import { purchaseRoutes } from './modules/purchases/purchases.routes.js';
import { resumeRoutes } from './modules/resumes/resumes.routes.js';
import { selectionRoutes } from './modules/selections/selections.routes.js';
import { uploadRoutes } from './modules/uploads/uploads.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';
import { registerAuth } from './plugins/auth.js';
import { registerDb } from './plugins/db.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { registerRateLimit } from './plugins/rate-limit.js';
import { registerRedis } from './plugins/redis.js';
import { registerSwagger } from './plugins/swagger.js';
import { registerZod } from './plugins/zod.js';
import type { AppInstance } from './types/app-instance.js';

export interface BuildAppOptions {
  config?: AppConfig;
  logger?: Logger;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<AppInstance> {
  const config = options.config ?? loadConfig();
  const logger =
    options.logger ??
    createLogger({
      level: config.LOG_LEVEL,
      env: config.NODE_ENV,
      pretty: config.NODE_ENV === 'development',
    });

  const app = Fastify<Server, IncomingMessage, ServerResponse, FastifyBaseLogger, ZodTypeProvider>({
    loggerInstance: logger,
    trustProxy: config.TRUST_PROXY,
    bodyLimit: config.REQUEST_BODY_LIMIT_BYTES,
    requestIdHeader: 'x-request-id',
  });

  registerZod(app);
  app.decorate('config', config);

  const db = createPrisma(config.DATABASE_URL);
  const redis = createRedis(config.REDIS_URL);
  const cache = createCache(redis);
  registerDb(app, db);
  registerRedis(app, redis, cache);

  registerErrorHandler(app);

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(cors, {
    origin: config.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });

  await app.register(cookie);

  await app.register(multipart, {
    limits: {
      fileSize: config.MAX_UPLOAD_MB * 1024 * 1024,
      files: 1,
      fields: 10,
      parts: 12,
    },
  });

  const services = createServices({ config, db, cache, redis, logger });

  registerAuth(app, { security: services.security, users: services.users });
  await registerRateLimit(app, config);
  await registerSwagger(app, config);

  app.get('/', async () => ({
    service: 'clickworker-api',
    version: '0.1.0',
    ...(config.NODE_ENV === 'production' ? {} : { docs: '/docs' }),
    health: '/healthz',
    ready: '/readyz',
    api: '/v1',
  }));

  await app.register(healthRoutes(services.health));

  await app.register(
    async (api) => {
      await api.register(authRoutes({ auth: services.auth, security: services.security, config }));
      await api.register(usersRoutes({ users: services.users, audit: services.audit }));
      await api.register(companyRoutes(services.users));
      await api.register(metaRoutes(services.meta));
      await api.register(jobRoutes(services.jobs));
      await api.register(resumeRoutes(services.resumes));
      await api.register(uploadRoutes(services.uploads));
      await api.register(applicationRoutes(services.applications));
      await api.register(atsRoutes(services.ats));
      await api.register(bookmarkRoutes(services.bookmarks));
      await api.register(selectionRoutes(services.selections));
      await api.register(chatRoutes(services.chat));
      await api.register(purchaseRoutes(services.purchases));
      await api.register(payoutRoutes(services.payouts));
      await api.register(adminPayoutRoutes(services.payouts));
      await api.register(adminRoutes(services.admin));
    },
    { prefix: '/v1' },
  );

  return app;
}
