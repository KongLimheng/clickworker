import { defineConfig } from 'vitest/config';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://clickworker:clickworker_dev_password@localhost:5432/clickworker_ats_test?schema=public';

// eslint-disable-next-line no-restricted-exports -- Vitest config files require a default export.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', 'src/**/*.int.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      JWT_ACCESS_SECRET: 'test-access-secret-that-is-long-enough-0123456789',
      REFRESH_TOKEN_PEPPER: 'test-refresh-pepper-that-is-long-enough-0123456789',
      PASSWORD_HASH_ROUNDS: '4',
      LOG_LEVEL: 'silent',
      PAYMENTS_AUTO_VERIFY: 'true',
      STORAGE_DRIVER: 'local',
    },
  },
});
