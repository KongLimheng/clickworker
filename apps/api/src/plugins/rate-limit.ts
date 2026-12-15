import rateLimit from '@fastify/rate-limit';
import type { AppConfig } from '@repo/config';
import type { AppInstance } from '../types/app-instance.js';

export async function registerRateLimit(app: AppInstance, config: AppConfig): Promise<void> {
  await app.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_MAX,
    timeWindow: '1 minute',
    redis: app.redis,
    nameSpace: 'api:ratelimit:',
    skipOnError: true,
    errorResponseBuilder: (request, context) => ({
      error: {
        code: 'RATE_LIMITED',
        message: `Too many requests. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
        requestId: request.id,
      },
    }),
  });
}
