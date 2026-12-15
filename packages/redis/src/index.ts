import { Redis } from 'ioredis';

export type { Redis } from 'ioredis';

export interface RedisOptions {
  /** BullMQ requires maxRetriesPerRequest: null and no ready check. */
  role?: 'cache' | 'queue';
  keyPrefix?: string;
}

export function createRedis(url: string, options: RedisOptions = {}): Redis {
  const role = options.role ?? 'cache';
  return new Redis(url, {
    ...(options.keyPrefix ? { keyPrefix: options.keyPrefix } : {}),
    maxRetriesPerRequest: role === 'queue' ? null : 2,
    ...(role === 'queue' ? { enableReadyCheck: false } : {}),
    lazyConnect: false,
  });
}

export async function closeRedis(client: Redis): Promise<void> {
  if (client.status === 'end') return;
  await client.quit().catch(() => client.disconnect());
}

/** `<app>:<module>:<entity>:<id>` — see AGENTS.md section 10. */
export function cacheKey(app: string, module: string, entity: string, id: string): string {
  return `${app}:${module}:${entity}:${id}`;
}

export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * Thin JSON cache. The TTL argument is required on purpose: every cached key has
 * a bounded lifetime and Postgres remains the source of truth.
 */
export function createCache(client: Redis): Cache {
  return {
    async get<T>(key: string): Promise<T | null> {
      const raw = await client.get(key);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        await client.del(key);
        return null;
      }
    },
    async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
      if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) {
        throw new Error('Cache entries require a positive TTL');
      }
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    },
    async delete(key: string): Promise<void> {
      await client.del(key);
    },
  };
}

export interface BullConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  maxRetriesPerRequest: null;
  enableReadyCheck: false;
}

/**
 * BullMQ creates and owns its own blocking/non-blocking connections. Pass this
 * plain options object so it does not share a command connection with the cache.
 */
export function createBullConnection(url: string): BullConnectionOptions {
  const parsed = new URL(url);
  const db = parsed.pathname.length > 1 ? Number(parsed.pathname.slice(1)) : undefined;
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(db !== undefined && Number.isInteger(db) ? { db } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

export const QUEUE_NAMES = {
  EMAIL: 'email',
  MAINTENANCE: 'maintenance',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
