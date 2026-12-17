import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadConfig } from '@repo/config';
import type { DatabaseClient } from '@repo/db';
import { createLogger } from '@repo/logger';
import { AuthResponseSchema, type UserResponseSchema } from '@repo/contracts';
import { hash } from 'bcryptjs';
import { z } from 'zod';

import { buildApp } from '../../app.js';
import type { AppInstance } from '../../types/app-instance.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RESOURCES_FILE = path.resolve(HERE, '../../../.vitest-int-resources.json');

const testResourcesSchema = z.object({
  databaseUrl: z.url(),
  redisUrl: z.url(),
});

type TestResources = z.infer<typeof testResourcesSchema>;

function loadResources(): TestResources {
  try {
    const parsed: unknown = JSON.parse(readFileSync(RESOURCES_FILE, 'utf8'));
    return testResourcesSchema.parse(parsed);
  } catch {
    throw new Error('Integration test resources are missing. Run tests with npm run test:int.');
  }
}

export function createTestConfig(overrides: Record<string, string | undefined> = {}) {
  const resources = loadResources();
  return loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: resources.databaseUrl,
    REDIS_URL: resources.redisUrl,
    JWT_ACCESS_SECRET: 'integration-access-secret-that-is-long-enough-0123456789',
    REFRESH_TOKEN_PEPPER: 'integration-refresh-pepper-that-is-long-enough-0123456789',
    PASSWORD_HASH_ROUNDS: '4',
    LOG_LEVEL: 'silent',
    PAYMENTS_AUTO_VERIFY: 'true',
    STORAGE_DRIVER: 'local',
    LOCAL_UPLOAD_DIR: '/tmp/clickworker-ats-test-uploads',
    RATE_LIMIT_MAX: '100000',
    AUTH_RATE_LIMIT_MAX: '1000',
    COOKIE_SECURE: 'false',
    CORS_ORIGINS: 'http://localhost:5173',
    ...overrides,
  });
}

/** Extra-field response used to prove response schemas strip internal fields. */
const extraFieldResponseSchema = z.object({ visible: z.string() });

export async function createTestApp(
  configOverrides: Record<string, string | undefined> = {},
): Promise<AppInstance> {
  const config = createTestConfig(configOverrides);
  const logger = createLogger({ level: 'silent', env: 'test', pretty: false });
  const app = await buildApp({ config, logger });

  app.get(
    '/__test/extra-field',
    { schema: { response: { 200: extraFieldResponseSchema } } },
    async (_request, reply) => {
      const payload = { visible: 'ok', internalSecret: 'must-not-leak' };
      return reply.send(payload);
    },
  );

  return app;
}

export async function resetDatabase(db: DatabaseClient): Promise<void> {
  const rows = await db.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (rows.length === 0) return;
  const tables = rows.map((row) => `"${row.tablename.replaceAll('"', '""')}"`).join(', ');
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}

export interface TestSession {
  user: z.infer<typeof UserResponseSchema>['user'];
  accessToken: string;
  userId: string;
}

export async function registerSeeker(
  app: AppInstance,
  overrides: { email?: string; name?: string; password?: string } = {},
): Promise<TestSession> {
  const email = overrides.email ?? 'seeker@test.local';
  const response = await app.inject({
    method: 'POST',
    url: '/v1/auth/register',
    payload: {
      role: 'SEEKER',
      name: overrides.name ?? 'Test Seeker',
      email,
      password: overrides.password ?? 'Passw0rd1',
    },
  });
  if (response.statusCode !== 201) {
    throw new Error(`Seeker registration failed: ${response.body}`);
  }
  const body = AuthResponseSchema.parse(response.json());
  return { user: body.user, accessToken: body.accessToken, userId: body.user.id };
}

export async function registerEmployer(
  app: AppInstance,
  overrides: { email?: string; name?: string; companyName?: string; password?: string } = {},
): Promise<TestSession> {
  const email = overrides.email ?? 'employer@test.local';
  const companyName = overrides.companyName ?? 'Test Company';
  const response = await app.inject({
    method: 'POST',
    url: '/v1/auth/register',
    payload: {
      role: 'EMPLOYER',
      name: overrides.name ?? 'Test Employer',
      email,
      password: overrides.password ?? 'Passw0rd1',
      companyName,
      contactName: overrides.name ?? 'Test Employer',
    },
  });
  if (response.statusCode !== 201) {
    throw new Error(`Employer registration failed: ${response.body}`);
  }
  const body = AuthResponseSchema.parse(response.json());
  return { user: body.user, accessToken: body.accessToken, userId: body.user.id };
}

export async function createAdmin(
  app: AppInstance,
  options: { email?: string; password?: string } = {},
): Promise<TestSession> {
  const email = options.email ?? 'admin@test.local';
  const password = options.password ?? 'Admin1234';
  const passwordHash = await hash(password, 4);
  const user = await app.db.user.create({
    data: {
      role: 'ADMIN',
      status: 'ACTIVE',
      email,
      name: 'Test Admin',
      passwordHash,
    },
  });
  const response = await app.inject({
    method: 'POST',
    url: '/v1/auth/login',
    payload: { identifier: email, password },
  });
  if (response.statusCode !== 200) {
    throw new Error(`Admin login failed: ${response.body}`);
  }
  const body = AuthResponseSchema.parse(response.json());
  return { user: body.user, accessToken: body.accessToken, userId: user.id };
}

export function authHeader(token: string): { authorization: string } {
  return { authorization: `Bearer ${token}` };
}
