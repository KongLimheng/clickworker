import type { HealthRepository } from './health.repository.js';

export interface RedisPinger {
  ping(): Promise<string>;
}

export interface HealthServiceDeps {
  repo: HealthRepository;
  redis: RedisPinger;
  version: string;
}

export function createHealthService({ repo, redis, version }: HealthServiceDeps) {
  const service = 'clickworker-api';

  return {
    liveness() {
      return {
        status: 'ok' as const,
        service,
        version,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      };
    },

    async readiness() {
      let database: 'up' | 'down' = 'up';
      let databaseLatencyMs: number | null = null;
      let redisStatus: 'up' | 'down' = 'up';
      let redisLatencyMs: number | null = null;

      const dbStarted = Date.now();
      try {
        await repo.ping();
        databaseLatencyMs = Date.now() - dbStarted;
      } catch {
        database = 'down';
      }

      const redisStarted = Date.now();
      try {
        const pong = await redis.ping();
        if (pong !== 'PONG') redisStatus = 'down';
        redisLatencyMs = Date.now() - redisStarted;
      } catch {
        redisStatus = 'down';
      }

      const healthy = database === 'up' && redisStatus === 'up';
      return {
        status: healthy ? ('ok' as const) : ('degraded' as const),
        service,
        version,
        database,
        databaseLatencyMs,
        redis: redisStatus,
        redisLatencyMs,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      };
    },
  };
}

export type HealthService = ReturnType<typeof createHealthService>;
