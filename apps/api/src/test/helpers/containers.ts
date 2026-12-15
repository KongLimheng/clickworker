import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';

export interface TestContainers {
  databaseUrl: string;
  redisUrl: string;
  stop(): Promise<void>;
}

/** Starts throwaway Postgres and Redis instances for integration tests. */
export async function startTestContainers(): Promise<TestContainers> {
  const postgres: StartedPostgreSqlContainer = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('clickworker_test')
    .withUsername('clickworker')
    .withPassword('clickworker_test_password')
    .start();

  const redis: StartedTestContainer = await new GenericContainer('redis:7-alpine')
    .withExposedPorts(6379)
    .start();

  return {
    databaseUrl: postgres.getConnectionUri(),
    redisUrl: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
    async stop(): Promise<void> {
      await Promise.all([redis.stop(), postgres.stop()]);
    },
  };
}
