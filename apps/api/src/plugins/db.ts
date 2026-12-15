import type { DatabaseClient } from '@repo/db';
import type { AppInstance } from '../types/app-instance.js';

export function registerDb(app: AppInstance, db: DatabaseClient): void {
  app.decorate('db', db);
  app.addHook('onClose', async () => {
    await db.$disconnect();
  });
}
