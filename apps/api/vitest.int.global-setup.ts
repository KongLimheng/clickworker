import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { startTestContainers } from './src/test/helpers/containers.js';

const API_ROOT = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(API_ROOT, '../..');
const RESOURCES_FILE = path.join(API_ROOT, '.vitest-int-resources.json');

// eslint-disable-next-line no-restricted-exports -- Vitest global setup files require a default export.
export default async function globalSetup(): Promise<() => Promise<void>> {
  const containers = await startTestContainers();
  const prismaCli = path.join(REPO_ROOT, 'node_modules/prisma/build/index.js');

  try {
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: path.join(REPO_ROOT, 'packages/db'),
      env: { ...process.env, DATABASE_URL: containers.databaseUrl },
      stdio: 'pipe',
    });
  } catch (error) {
    await containers.stop();
    throw error;
  }

  writeFileSync(
    RESOURCES_FILE,
    JSON.stringify({ databaseUrl: containers.databaseUrl, redisUrl: containers.redisUrl }),
  );

  return async () => {
    try {
      unlinkSync(RESOURCES_FILE);
    } catch {
      // Already removed.
    }
    await containers.stop();
  };
}
