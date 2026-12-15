import type { DatabaseClient } from '@repo/db';

export function createHealthRepository(db: DatabaseClient) {
  return {
    async ping(): Promise<void> {
      await db.$queryRaw`SELECT 1`;
    },
  };
}

export type HealthRepository = ReturnType<typeof createHealthRepository>;
