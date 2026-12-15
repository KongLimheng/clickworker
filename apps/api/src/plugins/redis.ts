import { closeRedis, type Cache, type Redis } from '@repo/redis';
import type { AppInstance } from '../types/app-instance.js';

export function registerRedis(app: AppInstance, redis: Redis, cache: Cache): void {
  app.decorate('redis', redis);
  app.decorate('cache', cache);
  app.addHook('onClose', async () => {
    await closeRedis(redis);
  });
}
