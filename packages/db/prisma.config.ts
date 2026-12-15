import path from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';
import { defineConfig, env } from 'prisma/config';

const here = path.dirname(fileURLToPath(import.meta.url));

// The Prisma CLI runs with packages/db as cwd. Environment variables that are
// already set (Docker, CI, testcontainers) win over the local .env files.
for (const file of [path.resolve(here, '.env'), path.resolve(here, '../../.env')]) {
  dotenv.config({ path: file, quiet: true });
}

// eslint-disable-next-line no-restricted-exports -- Prisma CLI config files require a default export.
export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  migrations: {
    path: path.join('prisma', 'migrations'),
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
