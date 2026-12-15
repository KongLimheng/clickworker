import { IsoDateSchema } from '@repo/contracts';
import { z } from 'zod';

export const livenessResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
  uptimeSeconds: z.number().int().min(0),
  timestamp: IsoDateSchema,
});

export const readinessResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  version: z.string(),
  database: z.enum(['up', 'down']),
  databaseLatencyMs: z.number().int().min(0).nullable(),
  redis: z.enum(['up', 'down']),
  redisLatencyMs: z.number().int().min(0).nullable(),
  uptimeSeconds: z.number().int().min(0),
  timestamp: IsoDateSchema,
});
