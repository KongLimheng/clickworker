# Project Memory — Clickworker ATS Monorepo

This file records durable project context: what was built, why decisions were made, and
what remains. For coding rules and conventions see `AGENTS.md`; for endpoints see
`docs/API.md`; for setup see `README.md`.

## 1. Origin and objective

- Started as a Vite/React frontend (`apps/web`) whose features were implemented in legacy
  JavaScript over `localStorage` (`apps/web/public/legacy`).
- Goal: turn the repository into an npm-workspaces Turborepo and build a production-shaped
  Node.js backend that mirrors the frontend's data model and business rules, following the
  `senior-backend` skill and the rules in `AGENTS.md`.
- The legacy backend was removed and rebuilt from scratch against `AGENTS.md` (Fastify 5,
  Prisma 7, Zod 4, modular routes → service → repository). The frontend auth/session
  flow now uses the API (in-memory access token + refresh cookie); the remaining screens
  are still on the legacy storage bridge while the typed API client in
  `apps/web/src/lib/api.ts` is extended feature by feature.

## 2. Stack and versions

- Package manager: npm workspaces (`packageManager: npm@12.2.0`); no pnpm/yarn, no
  `workspace:*` versions (internal packages use `"*"`).
- Monorepo: Turborepo 2.11.x (`tasks` in `turbo.json`).
- Runtime: Node.js ESM, TypeScript strict (`noUncheckedIndexedAccess`), Node >= 20.19.
- API: Fastify 5 + `fastify-type-provider-zod` 7, Zod 4 (`z.email()`, `z.url()`,
  `z.iso.datetime()`, `z.strictObject`).
- Database: PostgreSQL 16 via Prisma 7.10.1 with `@prisma/adapter-pg` and `prisma-client`
  generator output to `packages/db/src/generated/prisma` (gitignored).
- Cache/queue: Redis 7 via `ioredis` 6; BullMQ 6 for maintenance jobs.
- Logging: Pino via `@repo/logger` (pretty in development, JSON otherwise).
- Tests: Vitest 5; Testcontainers (`@testcontainers/postgresql` + generic Redis container)
  for integration tests.
- Lint/format: ESLint 9 flat config (`eslint.config.mjs`), Prettier, Husky 9 + lint-staged.

## 3. Workspace layout

```
apps/api        Fastify server (src/server.ts), worker (src/worker.ts), app builder (src/app.ts)
apps/web        Vite + React 19 frontend + typed API client (src/lib/api.ts) + API-backed auth/session (src/auth)
packages/contracts  Zod schemas/types split into feature folders; depends only on zod
packages/db     Prisma schema/migrations/seed + createPrisma(url)
packages/redis  createRedis, closeRedis, createCache (TTL required), createBullConnection, QUEUE_NAMES
packages/config loadConfig(): Zod-validated env + absolute uploadRoot
packages/logger createLogger()
packages/typescript-config  base.json + library.json
```

### API structure (`apps/api/src`)

- `app.ts` builds the Fastify instance and registers plugins in order: Zod compilers →
  config/logger → db → redis → error handler → security (helmet/cors/cookie/multipart) →
  auth → rate limit → swagger → root/health routes → `/v1` feature routes. It never
  listens. `server.ts` listens + graceful shutdown; `worker.ts` runs BullMQ + graceful
  shutdown.
- `container.ts` wires services with factories and lazy indirection for the
  purchases ↔ resumes and applications ↔ ats dependency cycles.
- Modules (`routes → service → repository → Prisma`): `admin`, `applications`, `ats`,
  `audit`, `auth`, `bookmarks`, `chat`, `companies`, `health`, `jobs`, `meta`, `payouts`,
  `purchases`, `resumes`, `uploads`, `users`.
- Cross-module calls go through services only; repositories are module-private.
- `plugins/`: `auth`, `db`, `error-handler`, `rate-limit`, `redis`, `request-context`,
  `security`, `storage`, `swagger`, `zod`.
- `shared/`: `errors.ts` (`AppError` subclasses), `pagination.ts`, `serializers.ts`,
  `types.ts`, `validation.ts`, `utils/matching.ts` (deterministic match score).
- `jobs/`: `expire-jobs`, `publish-resumes`, `cleanup-tokens` with Zod payload schemas.
- `test/helpers/`: `containers.ts` (Testcontainers), `int-app.ts` (test app factory +
  helpers), `fakes.ts` (unit-test stubs/config).

### Contracts (`packages/contracts/src`)

- Feature folders: `common`, `users`, `auth`, `companies`, `jobs`, `uploads`, `resumes`,
  `applications`, `ats`, `bookmarks`, `chat`, `purchases`, `payouts`, `audit`, `admin`,
  `meta`.
- Schema exports are PascalCase with `*Schema` suffix (e.g. `ErrorResponseSchema`,
  `CreateJobRequestSchema`); inferred types keep the existing DTO-ish names (e.g. `JobDto`,
  `ResumeDto`, `ApiErrorBody`, `AuthResponse`).
- External request bodies use `z.strictObject`; response schemas strip unknown/internal
  fields. `helpers.ts` and `domain.ts` hold pure pricing/completeness/format helpers and
  shared constants (`JOB_LIFE_DAYS = 30`, `RESUME_MIN_COMPLETE = 30`, `OWNER_SHARE = 0.7`,
  `PAYOUT_MIN = 25`, sector weights, stages, banks, sectors, etc.).
- NodeNext imports use `.js` extensions inside source.

## 4. Business rules preserved from the frontend

- **Resume pricing:** `$1` base + role weight (entry 0 / specialist 3 / manager 5 /
  executive 8) + sector weight (`SECTOR_PRICE_WEIGHT`, default 1) + experience
  `min(8, years * 0.55)` + skills `min(3, count * 0.25)` + languages
  `min(3, max(0, count - 1))`; rounded to nearest `$0.50` and clamped to `$1–$25`.
- **Unlock revenue:** `OWNER_SHARE_PERCENT` default 70% to resume owner, remainder to
  platform.
- **Free unlocks:** employers get `FREE_EMPLOYER_RESUMES` default 5 free unlocks.
- **Paid KHQR unlock:** creates `PENDING` purchase with `activeKey = pending:${employerId}:${resumeId}`,
  payment reference `CW-<resume suffix>-<employer suffix>`, and instructions. When
  `PAYMENTS_AUTO_VERIFY=true` (dev), it is immediately activated (`PAID`, verifiedAt set,
  `activeKey` cleared, audit `RESUME_UNLOCKED_PAID`). Otherwise employer/admin confirms or
  admin verifies; only `PENDING` can be confirmed/cancelled; refund clears `activeKey` and
  rejects double refund.
- **Idempotency:** `POST /purchases/free`, `POST /purchases/khqr`, `POST /payouts` accept
  optional `Idempotency-Key`. Same actor + same target replays the stored record; reused key
  with a different actor/target returns `409 IDEMPOTENCY_KEY_CONFLICT`. Stored in DB unique
  `idempotencyKey`.
- **Resume lifecycle:** seeker creates/updates resume (completeness computed over 22
  checks; submission requires `RESUME_MIN_COMPLETE` 30%), submits for review
  (`approval=PENDING`), admin approves/rejects; approved resumes can be published
  immediately or scheduled (`scheduledAt`, published by maintenance job); admin can
  unpublish/reject. Only published + approved + non-INACTIVE resumes are public/purchasable.
- **Bookmarks:** `POST /resumes/:id/bookmark` requires active `PAID`/`FREE` unlock for that
  employer + public resume (`403 RESUME_LOCKED` otherwise). `DELETE` is idempotent and does
  not check the lock; `GET` returns bookmark status + unlock state + quote.
- **ATS pipeline:** employer must hold an active unlock for the resume to add it (admins
  bypass). Candidate `scopeKey = ${employerId}:${resumeId}:${jobId ?? 'none'}` is unique.
  Create or moving a candidate onto an occupied scope returns `409 CANDIDATE_EXISTS`.
  Stages come from `APPLICATION_STAGES`/`PIPELINE_STAGES`; moving to `HIRED` marks resume
  hired; hired candidates cannot be deleted by employers (admins can). ATS stage updates
  sync the linked application via `ApplicationsService.syncStageFromAts` inside the same
  transaction.
- **Applications:** seeker applies to a published job with one of their resumes; duplicate
  application is a conflict. Submission auto-creates/links an ATS candidate (upsert by
  scope key) and stores a deterministic `matchScore` (sector + location + skill overlap +
  experience, clamped 35–99). Employer moves application stage (syncs ATS); seeker can
  withdraw. Chat thread between employer/seeker is unlocked after purchase/selection.
- **Payouts:** seeker/admin earnings = `publishedResumes * RESUME_REWARD_CENTS` ($0.10
  default) + 70% paid sales − committed non-rejected payouts. Minimum `$25`
  (`PAYOUT_MIN_CENTS`), one in-progress payout per user (`findPendingForUser` checks
  PENDING/APPROVED, `activeKey = pending:${userId}`), bank or KHQR method required, amount
  cannot exceed available balance. Profile bank details update inside the same transaction.
  Admin can approve/pay/reject (rejection reason required) and attach a receipt upload;
  finalized payouts cannot change; seeker can cancel pending.
- **Jobs:** employer creates drafts/published jobs; public list shows published non-expired
  jobs; jobs live 30 days (`JOB_LIFE_DAYS`); `publish`/`unpublish`/`renew`/`close` manage
  lifecycle; renew extends 30 days; saving jobs is idempotent; expired published jobs render
  as `EXPIRED` and are marked expired by maintenance job. Public job detail cache key
  `api:jobs:job:<id>` with 60s TTL; wildcard/owner updates invalidate cache.
- **Admin:** stats across modules; list/update users, jobs, resumes, purchases, payouts,
  audit logs; approve/reject resumes; verify/refund purchases. Suspending a user wraps
  `users.adminUpdate` + `auth.revokeAllSessions` + `jobs.unpublishAllByEmployer` +
  `resumes.unpublishAllByOwner` in one transaction (unit + integration regression tests).
  Admins cannot suspend themselves; cannot change role if the account owns jobs/resumes/
  applications.
- **Uploads:** local disk or S3 adapter; PDF/Word/text/PNG/JPEG; default 30 MB; per-resume
  attachment limits (10 total, 5 CVs); generated files (e.g. PDF export) are tracked;
  visibility checks on `GET /files/:id`; deleting upload clears storage; UI cleanup tests.
- **Contact/company:** public company directory by slug; public user profile; profile
  update schemas per role.
- **Maintenance worker:** repeatable BullMQ schedulers every
  `MAINTENANCE_INTERVAL_MINUTES` (default 15) for expire-jobs, publish-resumes,
  cleanup-tokens. Payloads validated with Zod; invalid payload throws
  `UnrecoverableError`; jobs have retries with exponential backoff.

## 5. API conventions and decisions

- Validation errors (`ValidationError`) map to HTTP **400** with code `VALIDATION_ERROR`
  and `details.issues` (aligned with `AGENTS.md` §8.3). Zod issue paths are flattened.
- Error envelope everywhere: `{ "error": { "code", "message", "details?", "requestId" } }`.
  `requestId` comes from `x-request-id` or Fastify's generated id; unknown route →
  `404 ROUTE_NOT_FOUND`; unhandled errors → `500 INTERNAL_ERROR` with no leak.
- Auth: JWT access token (`Authorization: Bearer ...`, TTL `ACCESS_TOKEN_TTL_SECONDS`
  default 900) + refresh token cookie (`COOKIE_NAME` default `cw_refresh`, HttpOnly,
  SameSite, path `/v1/auth`), refresh tokens stored hashed with pepper, rotation on
  refresh, revoke all on suspension/password change/logout. Suspended/deleted users fail
  auth loading (`401`), login returns `403 ACCOUNT_SUSPENDED`.
- Rate limits: global `RATE_LIMIT_MAX`/minute, auth routes `AUTH_RATE_LIMIT_MAX`/minute,
  refresh 60/minute. Redis-backed.
- Security: helmet, CORS allow-list with credentials (wildcard rejected by config),
  request body limit, multipart limits, trusted proxy config, `Idempotency-Key` allowed
  header.
- OpenAPI via `@fastify/swagger` + `@fastify/swagger-ui` at `/docs`; every route declares
  response schemas so serialization strips extra fields.
- Health: `/healthz` liveness, `/readyz` checks Postgres + Redis (`503` when down); both at
  root (not under `/v1`). `/` returns service info; `/v1/meta` returns UI constants
  (sectors, cities, benefits, types, stages, banks).
- Prisma rules: client only in `packages/db`; `prisma.config.ts` for CLI; migrations
  tracked in `packages/db/prisma/migrations` (`20261214173110_init`); seeded DB (13 users,
  14 jobs, 9 resumes, 7 applications, 3 purchases) via idempotent seed with stable IDs.
- ESLint flat config enforces `no-explicit-any`, no floating/misused promises, no non-null
  assertions, `import type`, no console (API/packages, logger/web exceptions), no default
  exports (TSX/config exceptions), no TS enums, no `.parse()` casts, no `process.env`
  outside `@repo/config`, plus architecture restrictions (web can't import server packages;
  routes can't import repositories/@repo/db; services can't import fastify/@repo/db; no
  cross-module repository imports; contracts only zod + relative; shared/ stays pure).
- `fake<T>(partial)` helper in `apps/api/src/test/helpers/fakes.ts` creates typed test
  doubles without `as` casts (`apps/api` disallows type assertions, including tests).

## 6. Testing status

- Unit tests (`npm test`): API 9 files / 54 tests — bookmarks lock enforcement, ATS
  scope collisions/update sync/HIRED guard/ownership, purchases (split, KHQR pending +
  auto-verify, idempotency, free allowance, confirm/cancel/refund), payouts (minimum,
  pending guard, available balance, method, idempotency, profile transaction, cancel/admin
  transitions), admin suspension transaction orchestration, contract pricing/completeness,
  deterministic match score, storage drivers (local traversal/idempotent delete, S3
  save/delete/presign/failure with mocked SDK), uploads service (resume linking,
  cleanup on failure, delete despite storage error, file visibility).
- Integration tests (`npm run test:int`): 4 files / 16 tests against Testcontainers
  Postgres 16 + Redis 7 with migrations applied — health/readiness/extra-field stripping,
  auth validation/error shape/strict bodies/conflict/login/401/404, free unlock idempotency
  - bookmark lock, ATS unlock requirement + duplicate scope collisions, admin suspension
    transaction + session invalidation + job unpublish + suspended login block, uploads
    multipart upload/serve/delete + private-file locking + unsupported MIME envelope.
- Testcontainers integration config uses `apps/api/vitest.int.config.ts` +
  `vitest.int.global-setup.ts`; resources passed via `.vitest-int-resources.json`
  (gitignored). Unit config excludes `*.int.test.ts`. `fileParallelism: false` because tests
  truncate shared tables.
- Web auth/session (done): auth modal login/register/demo/logout use `window.cwAuthBridge`
  backed by `apps/web/src/auth/session.ts`; startup restores the `cw_refresh` cookie via
  `POST /auth/refresh`, access token stays in memory, and legacy `currentUser` is mapped
  from `ApiUser` without reading/writing localStorage sessions (stale `cw_session_v1` is
  cleared). Seeker skill/preference are saved via `PATCH /users/me` after register;
  employer logo data URL is uploaded via `POST /uploads` and saved as `companyLogoUrl`.
  Forgot password and QR login show honest unavailable messages (no API endpoints).
- Web unit tests (`npm test -w @repo/web`): 4 files / 25 tests in Vitest (node env) —
  API client contract parsing/error envelopes/401 refresh dedupe/Idempotency-Key/uploads,
  session restore/login/logout/profile refresh-race behavior, legacy user mapping, and
  auth error messages. Web tests run as part of root `npm test`.

## 7. Environment / tooling notes

- Root `.env` is required for dev commands; `.env.example` documents every variable
  including `WEB_PUBLIC_URL`, `COOKIE_DOMAIN`, `PAYMENT_KHQR_IMAGE_URL`, `EMAIL_FROM`,
  `MAINTENANCE_INTERVAL_MINUTES`, S3 vars. Stale `ENABLE_SCHEDULER` and
  `apps/api/.env.example` were removed.
- Docker Compose (`docker-compose.yml`) provides Postgres 16 (`clickworker-postgres`),
  Redis 7 (`clickworker-redis`), and optional Adminer under profile `tools`.
- `apps/api/Dockerfile` uses `turbo prune @repo/api --docker`, `npm ci`, builds `@repo/api`
  with its dependencies, runs `node apps/api/dist/server.js`, healthchecks `/healthz`.
- Husky hooks exist at `.husky/pre-commit` (`npx lint-staged`) and `.husky/pre-push`
  (`npx turbo run typecheck test --affected`); root `prepare` runs `husky` and sets
  `core.hooksPath=.husky/_`. The repository is initialized with `origin` at
  `https://github.com/KongLimheng/clickworker.git`; run `npm install` or
  `npm run prepare` after cloning to activate hooks.
- CI: `.github/workflows/ci.yml` runs on pushes to `main` and pull requests
  (`npm ci`, `db:generate`, lint, typecheck, unit tests, build, integration tests),
  using the runner's Docker daemon for Testcontainers.
- Project skills live in `.opencode/skills/`: `clickworker-api` (API module workflow),
  `clickworker-domain` (business rules), `clickworker-web` (frontend/migration), and
  `clickworker-verify` (local checks + API smoke script). The `senior-backend` skill is
  also installed under `.opencode/skills/senior-backend`.
- No new third-party packages have been added since the initial stack set; changes to
  dependencies require explicit approval (AGENTS §3). Vitest is now also declared as a
  devDependency in `apps/web` (same version already used by `@repo/api`) and the web
  test script/config lives in `apps/web/vite.config.ts`. Web env `VITE_API_URL`
  (default `http://localhost:4000/v1`) is validated in `apps/web/src/lib/env.ts` and
  documented in `apps/web/.env.example`.

## 8. Remaining work / ideas

1. Migrate the React UI from the legacy localStorage bridge to the API one feature at a
   time (auth/session first, then jobs/applications, resumes/talent board, chat, payouts,
   admin), adding web tests as logic moves.
   - Done: auth + session (API login/register/demo/logout, refresh-cookie restore,
     post-register profile completion, employer logo upload, Vitest setup/tests). Legacy
     profile edit forms and other features still write localStorage until migrated;
     forgot-password/QR login stay unavailable until their API endpoints exist.
2. Add outbound email jobs (verification/reset/payout notifications) using the reserved
   `QUEUE_NAMES.EMAIL` queue and a provider adapter; currently no email delivery exists.
3. ~~Add automated coverage for S3 storage adapter and uploads service cleanup edge cases;
   optionally add integration tests for upload multipart/file streaming.~~ — done:
   `apps/api/src/plugins/storage.test.ts` (local + mocked S3 driver),
   `apps/api/src/modules/uploads/uploads.service.test.ts` (cleanup, visibility, delete
   despite storage failure) and `uploads.routes.int.test.ts` (multipart upload/serve/
   delete, private lock, unsupported MIME). A live-against-real-S3 test remains optional.
4. ~~Add CI workflow (lint/typecheck/test/test:int/build) once the repo is under git~~ —
   done: `.github/workflows/ci.yml` runs `npm ci`, `db:generate`, lint, typecheck,
   unit tests, build, and integration tests on pushes to `main` and pull requests with
   Node 22 and Docker-backed Testcontainers. Optional OpenAPI snapshot checks and
   rate-limit integration tests remain open.
5. Consider pagination/filter gaps and soft-delete semantics if product requirements grow
   (currently hard deletes on some resources with FK cascades/constraints).
