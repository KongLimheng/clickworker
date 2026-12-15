import { loadConfig, type AppConfig } from '@repo/config';

import type { AuditContext } from '../../shared/pagination.js';

/**
 * Builds a lightweight test double for a large service/repository contract.
 * Tests only supply the methods the code under test actually calls; any
 * unexpected call fails loudly with a TypeError.
 */
export function fake<T extends object>(methods: Partial<T>): T {
  return Object.assign(Object.create(null), methods);
}

export function testConfig(overrides: Record<string, string | undefined> = {}): AppConfig {
  const env: Record<string, string> = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://clickworker:clickworker@localhost:5432/clickworker_test?schema=public',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'unit-test-access-secret-01234567890123456789',
    REFRESH_TOKEN_PEPPER: 'unit-test-refresh-pepper-01234567890123456789',
    PASSWORD_HASH_ROUNDS: '4',
    LOG_LEVEL: 'silent',
    PAYMENTS_AUTO_VERIFY: 'false',
    STORAGE_DRIVER: 'local',
    RATE_LIMIT_MAX: '1000',
    AUTH_RATE_LIMIT_MAX: '100',
    COOKIE_SECURE: 'false',
    CORS_ORIGINS: 'http://localhost:5173',
  };
  return loadConfig({ ...env, ...overrides });
}

export function auditContext(overrides: Partial<AuditContext> = {}): AuditContext {
  return {
    actorId: 'actor-1',
    ip: '127.0.0.1',
    userAgent: 'vitest',
    requestId: 'req-1',
    ...overrides,
  };
}
