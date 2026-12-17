# Clickworker ATS

Monorepo for the Clickworker ATS job board and recruitment platform: a Vite + React 19
frontend and a Fastify 5 + Prisma 7 + PostgreSQL + Redis/BullMQ API, managed with npm
workspaces and Turborepo.

- **API:** REST under `/v1`, Zod 4 contracts, JWT access tokens + rotating refresh cookie,
  Swagger UI at `/docs`, Pino logging, local-disk or optional AWS S3 uploads, BullMQ
  maintenance worker.
- **Web:** Vite/React frontend with an API-backed auth/session flow, a typed
  `ClickworkerApi` client wired to `@repo/contracts`, and remaining screens still on the
  legacy localStorage bridge (migrated feature by feature).
- **Database:** PostgreSQL with Prisma migrations and an idempotent demo seed.

Full endpoint reference: [docs/API.md](docs/API.md).  
Project rules for contributors: [AGENTS.md](AGENTS.md).  
Project memory / decisions / status: [MEMORYS.md](MEMORYS.md).  
Project agent skills (OpenCode): `.opencode/skills/` — `clickworker-api`,
`clickworker-domain`, `clickworker-web`, and `clickworker-verify`.

## Repository layout

```
apps/
  api/                Fastify API server + BullMQ worker entry point
  web/                Vite + React frontend
packages/
  contracts/          Zod schemas + inferred types shared by api and web (zod only)
  db/                 Prisma schema, migrations, seed, createPrisma() client factory
  redis/              Redis connections, TTL cache helper, BullMQ connection + queue names
  config/             Zod-validated environment loader (loadConfig)
  logger/             Shared Pino logger factory
  typescript-config/  Shared tsconfig bases
```

## Requirements

- Node.js >= 20.19 (ESM, `"type": "module"`)
- npm 12.x (npm workspaces — never pnpm/yarn)
- Docker (PostgreSQL + Redis via Docker Compose; Testcontainers for integration tests)

## Quick start

```bash
npm install
cp .env.example .env          # then set JWT_ACCESS_SECRET and REFRESH_TOKEN_PEPPER
npm run db:up                 # starts postgres + redis with docker compose
npm run db:generate           # Prisma client into packages/db/src/generated
npm run db:deploy             # apply committed migrations
npm run db:seed               # optional demo data
npm run dev:api               # http://localhost:4000
npm run dev:web               # http://localhost:5173
npm run dev:worker            # BullMQ maintenance worker (separate process)
```

Useful URLs:

| URL                             | Purpose                               |
| ------------------------------- | ------------------------------------- |
| `http://localhost:5173`         | Web app                               |
| `http://localhost:4000/v1`      | REST API                              |
| `http://localhost:4000/docs`    | Swagger UI generated from Zod schemas |
| `http://localhost:4000/healthz` | Liveness probe                        |
| `http://localhost:4000/readyz`  | Readiness probe (Postgres + Redis)    |

Demo accounts created by the seed:

| Role     | Email                           | Password   |
| -------- | ------------------------------- | ---------- |
| Seeker   | `sokha.chan@clickworker.com.kh` | `demo123`  |
| Employer | `vet.por@clickworker.com.kh`    | `demo123`  |
| Admin    | `admin@clickworker.com.kh`      | `admin123` |

## Scripts

Run from the repo root. Cross-workspace tasks go through Turborepo.

| Command                                                      | Description                                             |
| ------------------------------------------------------------ | ------------------------------------------------------- |
| `npm run dev`                                                | Start web + api via Turborepo                           |
| `npm run dev:web` / `npm run dev:api` / `npm run dev:worker` | Start one process                                       |
| `npm run build`                                              | Build all workspaces                                    |
| `npm run typecheck`                                          | Type-check all workspaces                               |
| `npm run lint`                                               | ESLint (flat config, zero warnings) across workspaces   |
| `npm test`                                                   | Unit tests (Vitest)                                     |
| `npm run test:int`                                           | API integration tests (Testcontainers Postgres + Redis) |
| `npm run format` / `npm run format:check`                    | Prettier                                                |
| `npm run db:generate`                                        | Generate the Prisma client                              |
| `npm run db:deploy`                                          | Apply migrations (CI/production)                        |
| `npm run db:migrate`                                         | Create/apply a dev migration                            |
| `npm run db:seed`                                            | Seed demo data                                          |
| `npm run migrate:reset -w @repo/db`                          | Reset migrations + data (destructive)                   |
| `npm run db:studio`                                          | Prisma Studio                                           |

Workspace-specific scripts can be run with `npm run <script> -w <workspace>`, e.g.
`npm run test -w @repo/api`.

## Configuration

All runtime variables live in the root `.env` (see `.env.example` for the full list and
defaults). `packages/config` validates them with Zod once at startup — the API and worker
crash immediately on invalid config. Never read `process.env` outside
`packages/config` (Prisma CLI config and the seed are the only exceptions).

Key settings:

- `DATABASE_URL`, `REDIS_URL`
- `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_PEPPER` (minimum 32 characters each)
- `COOKIE_SECURE` / `COOKIE_SAME_SITE` (production requires `COOKIE_SECURE=true`)
- `STORAGE_DRIVER=local|s3`, `LOCAL_UPLOAD_DIR`, `MAX_UPLOAD_MB`, `S3_*`
- `PAYMENTS_AUTO_VERIFY` (development convenience: auto-activate KHQR unlocks)
- `OWNER_SHARE_PERCENT`, `RESUME_REWARD_CENTS`, `PAYOUT_MIN_CENTS`,
  `FREE_EMPLOYER_RESUMES`
- `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `REQUEST_BODY_LIMIT_BYTES`
- `MAINTENANCE_INTERVAL_MINUTES`

The web app reads `VITE_API_URL` (default `http://localhost:4000/v1`) from
`apps/web/.env` and validates it in `apps/web/src/lib/env.ts`.

## Uploads

Files are stored through a storage adapter (`apps/api/src/plugins/storage.ts`):

- **Local (default):** `STORAGE_DRIVER=local`, saved under `LOCAL_UPLOAD_DIR`
  (default `apps/api/storage/uploads`, resolved from the repo root). Files are served by
  `GET /v1/files/:id` with visibility checks.
- **AWS S3 (optional):** `STORAGE_DRIVER=s3` with `S3_REGION`, `S3_BUCKET` and either
  explicit credentials or the default AWS credential chain; `S3_ENDPOINT` and
  `S3_FORCE_PATH_STYLE` support S3-compatible providers. The API returns signed URLs
  instead of streaming bytes.

Limits: PDF, Word (`.doc`/`.docx`), text, PNG and JPEG; default 30 MB per file; files can
be linked to resumes as attachments (`CV`, `NIC`, `CERTIFICATE`, `IMAGE`, ...).

## Background worker

`npm run dev:worker` (or `npm run start:worker -w @repo/api` against built output) starts
the BullMQ worker on the `maintenance` queue and registers repeatable schedulers every
`MAINTENANCE_INTERVAL_MINUTES`:

- `expire-jobs` — marks expired published jobs
- `publish-resumes` — publishes approved resumes whose `scheduledAt` has passed
- `cleanup-tokens` — removes expired/revoked refresh tokens

Handlers validate their payload with Zod, are idempotent, and fail permanently with
`UnrecoverableError` on invalid payloads. The worker never runs inside the HTTP server
process.

## Testing

- **Unit tests:** `npm test` — API service tests with fake repositories/stubs, contract
  helper logic, deterministic match scoring, plus web unit tests for the API client,
  auth session store, and legacy user mapping. No database required. Run web only with
  `npm test -w @repo/web`.
- **Integration tests:** `npm run test:int` — starts throwaway Postgres and Redis
  containers with Testcontainers, applies Prisma migrations, and drives routes with
  `app.inject()` (no ports opened). Requires a running Docker daemon.

Unit and integration tests use Vitest. `npm run test:int` only runs in `@repo/api`.
GitHub Actions CI (`.github/workflows/ci.yml`) runs `npm ci`, Prisma generate, lint,
typecheck, unit tests, build, and integration tests on pushes to `main` and pull requests.

## Deployment notes

- Build the API with `apps/api/Dockerfile` (uses `turbo prune @repo/api --docker` and
  `npm ci`). The runtime serves `node apps/api/dist/server.js` and uses `/healthz` for its
  health check. Run the worker as a separate process/container with `dist/worker.js` and
  the same environment.
- Apply migrations with `npm run db:deploy` before starting new API instances.
- In production set strong secrets, `NODE_ENV=production`, `COOKIE_SECURE=true`, explicit
  `CORS_ORIGINS`, and either S3 storage or a persistent volume for local uploads.

## Known limitations / next steps

- Auth and session state are API-backed (`apps/web/src/auth/`, `src/lib/api.ts`); the
  remaining React screens still use the legacy localStorage JavaScript bridge. Wire each
  screen to the API feature by feature. Forgot-password and QR login are not implemented
  in the API yet and show unavailable messages.
- The `email` queue name is reserved in `@repo/redis`, but no outbound email job handler
  is implemented yet; audit/auth flows work without email delivery.
- The API/SQL migrations have only been exercised against local PostgreSQL 16 and
  Testcontainers; the S3 driver is unit-tested with a mocked AWS SDK, not against live S3.
