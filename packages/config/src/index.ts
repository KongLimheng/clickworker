import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import dotenv from 'dotenv';
import { z } from 'zod';

const booleanFrom = (fallback: boolean) =>
  z.preprocess((value) => {
    if (value === undefined || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase());
  }, z.boolean());

const intFrom = (fallback: number, min: number, max: number) =>
  z.preprocess(
    (value) => (value === undefined || value === '' ? fallback : Number(value)),
    z.number().int().min(min).max(max),
  );

const optionalString = z.preprocess(
  (value) => (value === undefined || value === '' ? undefined : value),
  z.string().optional(),
);

export const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: intFrom(4000, 1, 65_535),
    API_PUBLIC_URL: z.url().default('http://localhost:4000'),
    WEB_PUBLIC_URL: z.url().default('http://localhost:5173'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),
    TRUST_PROXY: booleanFrom(false),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    REDIS_URL: z.url().default('redis://localhost:6379'),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    REFRESH_TOKEN_PEPPER: z.string().min(32, 'REFRESH_TOKEN_PEPPER must be at least 32 characters'),
    ACCESS_TOKEN_TTL_SECONDS: intFrom(900, 60, 86_400),
    REFRESH_TOKEN_TTL_DAYS: intFrom(30, 1, 365),
    PASSWORD_HASH_ROUNDS: intFrom(12, 4, 15),
    COOKIE_NAME: z.string().default('cw_refresh'),
    COOKIE_SECURE: booleanFrom(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: optionalString,
    OWNER_SHARE_PERCENT: intFrom(70, 0, 100),
    RESUME_REWARD_CENTS: intFrom(10, 0, 10_000),
    PAYOUT_MIN_CENTS: intFrom(2500, 0, 10_000_000),
    FREE_EMPLOYER_RESUMES: intFrom(5, 0, 100),
    PAYMENTS_AUTO_VERIFY: booleanFrom(false),
    PAYMENT_EXPIRY_HOURS: intFrom(24, 1, 720),
    PAYMENT_KHQR_IMAGE_URL: optionalString,
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    LOCAL_UPLOAD_DIR: z.string().default('apps/api/storage/uploads'),
    MAX_UPLOAD_MB: intFrom(30, 1, 100),
    S3_REGION: optionalString,
    S3_BUCKET: optionalString,
    S3_ACCESS_KEY_ID: optionalString,
    S3_SECRET_ACCESS_KEY: optionalString,
    S3_ENDPOINT: optionalString,
    S3_FORCE_PATH_STYLE: booleanFrom(false),
    RATE_LIMIT_MAX: intFrom(300, 1, 100_000),
    AUTH_RATE_LIMIT_MAX: intFrom(10, 1, 1_000),
    REQUEST_BODY_LIMIT_BYTES: intFrom(1_048_576, 1024, 26_214_400),
    MAINTENANCE_INTERVAL_MINUTES: intFrom(15, 1, 1_440),
    EMAIL_FROM: z.string().default('Clickworker ATS <no-reply@clickworker.com.kh>'),
  })
  .superRefine((env, ctx) => {
    if (env.CORS_ORIGINS.includes('*')) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'Wildcard CORS origins are not allowed when credentials are enabled',
      });
    }
    if (env.COOKIE_SAME_SITE === 'none' && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SAME_SITE'],
        message: 'COOKIE_SAME_SITE=none requires COOKIE_SECURE=true',
      });
    }
    if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }
    if (env.STORAGE_DRIVER === 's3') {
      if (!env.S3_REGION) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_REGION'],
          message: 'S3_REGION is required for the S3 storage driver',
        });
      }
      if (!env.S3_BUCKET) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_BUCKET'],
          message: 'S3_BUCKET is required for the S3 storage driver',
        });
      }
      if (
        (env.S3_ACCESS_KEY_ID && !env.S3_SECRET_ACCESS_KEY) ||
        (!env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_ACCESS_KEY_ID'],
          message:
            'Set both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, or neither to use the AWS credential chain',
        });
      }
    }
  });

export type AppConfig = z.infer<typeof configSchema> & {
  /** Absolute local upload directory used by the local storage adapter. */
  uploadRoot: string;
};

export type ConfigOverrides = Record<string, string | undefined>;

/**
 * Validates configuration once at process start. Dotenv is loaded here so no
 * other package or app reads process.env directly.
 */
function findRepoRoot(start: string): string {
  let current = start;
  for (;;) {
    const packageJson = path.join(current, 'package.json');
    if (existsSync(packageJson)) {
      try {
        const parsed = JSON.parse(readFileSync(packageJson, 'utf8')) as { workspaces?: unknown };
        if (parsed.workspaces) return current;
      } catch {
        // A malformed package.json is reported by npm; keep walking.
      }
    }
    const parent = path.dirname(current);
    if (parent === current) return start;
    current = parent;
  }
}

export function loadConfig(overrides: ConfigOverrides = {}): AppConfig {
  const repoRoot = findRepoRoot(process.cwd());
  for (const file of [path.join(repoRoot, '.env'), path.resolve('.env')]) {
    if (existsSync(file)) dotenv.config({ path: file, quiet: true });
  }

  const parsed = configSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env.`);
  }

  return {
    ...parsed.data,
    uploadRoot: path.resolve(repoRoot, parsed.data.LOCAL_UPLOAD_DIR),
  };
}
