import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from './generated/prisma/client.js';

export * from './generated/prisma/client.js';

export type DatabaseClient = PrismaClient;

/**
 * The only place a Prisma client is constructed. The API injects the instance
 * through its db plugin, which keeps repositories testable and avoids the global
 * singleton pattern Prisma's docs use for scripts.
 */
export function createPrisma(connectionString: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}
