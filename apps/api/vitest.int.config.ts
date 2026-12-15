import { defineConfig } from 'vitest/config';

// eslint-disable-next-line no-restricted-exports -- Vitest config files require a default export.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.int.test.ts'],
    globalSetup: ['./vitest.int.global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
