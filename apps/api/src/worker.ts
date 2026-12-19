import { Queue, Worker, UnrecoverableError, type Job } from 'bullmq';

import { loadConfig } from '@repo/config';
import { createPrisma } from '@repo/db';
import { createLogger } from '@repo/logger';
import { QUEUE_NAMES, closeRedis, createBullConnection, createCache, createRedis } from '@repo/redis';

import { createServices } from './container.js';
import { createCleanupTokensJob } from './jobs/cleanup-tokens.job.js';
import { createExpireJobsJob } from './jobs/expire-jobs.job.js';
import { createExpirePaymentsJob } from './jobs/expire-payments.job.js';
import { createPublishResumesJob } from './jobs/publish-resumes.job.js';

export const MAINTENANCE_JOB_NAMES = {
  EXPIRE_JOBS: 'expire-jobs',
  EXPIRE_PAYMENTS: 'expire-payments',
  PUBLISH_RESUMES: 'publish-resumes',
  CLEANUP_TOKENS: 'cleanup-tokens',
} as const;

export type MaintenanceJobName = (typeof MAINTENANCE_JOB_NAMES)[keyof typeof MAINTENANCE_JOB_NAMES];

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger({
    level: config.LOG_LEVEL,
    env: config.NODE_ENV,
    pretty: config.NODE_ENV === 'development',
    service: 'clickworker-worker',
  });

  const db = createPrisma(config.DATABASE_URL);
  const redis = createRedis(config.REDIS_URL);
  const cache = createCache(redis);
  const services = createServices({ config, db, cache, redis, logger });

  const handlers: Record<string, (job: Job) => Promise<unknown>> = {
    [MAINTENANCE_JOB_NAMES.EXPIRE_JOBS]: createExpireJobsJob(services.jobs),
    [MAINTENANCE_JOB_NAMES.EXPIRE_PAYMENTS]: createExpirePaymentsJob(services.purchases),
    [MAINTENANCE_JOB_NAMES.PUBLISH_RESUMES]: createPublishResumesJob(services.resumes),
    [MAINTENANCE_JOB_NAMES.CLEANUP_TOKENS]: createCleanupTokensJob(services.auth),
  };

  const connection = createBullConnection(config.REDIS_URL);

  const worker = new Worker(
    QUEUE_NAMES.MAINTENANCE,
    async (job) => {
      const handler = handlers[job.name];
      if (!handler) {
        throw new UnrecoverableError(`Unknown maintenance job: ${job.name}`);
      }
      const result = await handler(job);
      logger.info({ jobId: job.id, jobName: job.name, result }, 'maintenance job finished');
      return result;
    },
    { connection, concurrency: 2 },
  );

  worker.on('failed', (job, error) => {
    logger.error({ err: error, jobId: job?.id, jobName: job?.name }, 'maintenance job failed');
  });
  worker.on('error', (error) => {
    logger.error({ err: error }, 'maintenance worker error');
  });

  const queue = new Queue(QUEUE_NAMES.MAINTENANCE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  });

  const intervalMs = config.MAINTENANCE_INTERVAL_MINUTES * 60_000;
  for (const jobName of Object.values(MAINTENANCE_JOB_NAMES)) {
    await queue.upsertJobScheduler(
      `maintenance:${jobName}`,
      { every: intervalMs },
      { name: jobName, data: {} },
    );
  }

  logger.info(
    {
      queue: QUEUE_NAMES.MAINTENANCE,
      intervalMinutes: config.MAINTENANCE_INTERVAL_MINUTES,
      jobs: Object.values(MAINTENANCE_JOB_NAMES),
    },
    'clickworker worker ready',
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'worker shutting down');
    try {
      await worker.close();
      await queue.close();
      await closeRedis(redis);
      await db.$disconnect();
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, 'worker shutdown failed');
      process.exit(1);
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'unhandled promise rejection');
  });
  process.once('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'uncaught exception');
    void shutdown('uncaughtException');
  });
}

void main();
