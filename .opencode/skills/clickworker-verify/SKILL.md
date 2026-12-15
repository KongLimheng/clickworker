---
name: clickworker-verify
description: Verify Clickworker ATS changes locally with Postgres/Redis, migrations and seed data, lint/typecheck/unit/integration/build checks, curl smoke tests, and the API Docker image. Use when testing a change, debugging failures, or preparing to push/release.
---

# Clickworker Verification

Run commands from the repository root. Requirements: Node >= 20.19, npm 12, and a running Docker daemon (for Compose and Testcontainers).

## Local bootstrap

```bash
npm install
cp .env.example .env    # set real JWT_ACCESS_SECRET / REFRESH_TOKEN_PEPPER (openssl rand -hex 32)
npm run db:up           # Postgres 16 + Redis 7 via docker compose
npm run db:generate     # Prisma client into packages/db/src/generated (gitignored)
npm run db:deploy       # apply committed migrations
npm run db:seed         # demo data (optional, idempotent)
```

Useful commands: `npm run dev:api` (4000), `npm run dev:web` (5173), `npm run dev:worker` (BullMQ maintenance worker, separate process), `npm run db:down`.

Demo accounts from the seed:

| Role     | Email                           | Password   |
| -------- | ------------------------------- | ---------- |
| Seeker   | `sokha.chan@clickworker.com.kh` | `demo123`  |
| Employer | `vet.por@clickworker.com.kh`    | `demo123`  |
| Admin    | `admin@clickworker.com.kh`      | `admin123` |

## Definition of Done (must run before finishing)

```bash
npm run db:generate
npm run lint          # zero errors, zero warnings
npm run typecheck
npm test              # unit tests; no DB needed
npm run test:int      # API integration tests; Testcontainers Postgres + Redis (~22s)
npm run build
```

- `npm run test:int` uses `apps/api/vitest.int.config.ts` + `vitest.int.global-setup.ts`; throwaway containers apply Prisma migrations. `.vitest-int-resources.json` is generated/gitignored. It requires Docker.
- Report exactly which commands ran and their results; say explicitly if something could not run.
- Never bypass Husky hooks (`--no-verify`). Pre-commit runs `npx lint-staged`; pre-push runs `npx turbo run typecheck test --affected`.

## API smoke test

Build first (`npm run build -w @repo/api` or `npm run build`) and ensure port 4000 is free. The helper script starts the built server, checks endpoints, and cleans up:

```bash
bash .opencode/skills/clickworker-verify/scripts/smoke-api.sh
```

Expected behavior:

- `GET /` returns service info; `GET /healthz` 200 liveness; `GET /readyz` 200 with `database: "up"`, `redis: "up"` (503 when either is down).
- `GET /docs/` serves Swagger UI.
- Invalid login body returns **400** with `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { "issues": [...] }, "requestId": "..." } }`.
- Demo seeker login works and returns `{ user, accessToken, ... }`.
- `GET /v1/jobs?limit=2` returns `{ data, meta: { page, limit, total, totalPages } }`.
- Always stop the server process afterward and verify the port is free.

## Docker image verification

```bash
docker build -f apps/api/Dockerfile -t clickworker-api:verify .
docker run --rm --network host --env-file .env clickworker-api:verify
# in another shell:
curl -sS http://127.0.0.1:4000/readyz
```

Then stop the container and remove the local test image. The Dockerfile requires `turbo prune @repo/api --docker`, copies `tsconfig.base.json` into the pruned tree, and builds with `--env-mode=loose` plus a build-time placeholder `DATABASE_URL` for `prisma generate`.

## Common failures / gotchas

- **Stale contracts:** rebuild `@repo/contracts` after editing it (`npm run build -w @repo/contracts`); imports require `.js` extensions under NodeNext.
- **Prisma client missing/stale:** run `npm run db:generate`; never commit `packages/db/src/generated/`.
- **Integration test resource errors:** run the full `npm run test:int` script (global setup creates `.vitest-int-resources.json`), not raw vitest.
- **Port 4000 busy:** find and stop the previous server before starting another (`ss -ltnp | grep ':4000'`).
- **ESLint failures in API tests:** `as` casts are forbidden; use `fake<T>()` from `src/test/helpers/fakes.ts` and typed `vi.fn<...>()`.
- **Env changes:** add variables to `packages/config` and root `.env.example`; never read `process.env` in API code outside `packages/config`.
- **Validation status:** 400 (`VALIDATION_ERROR`), not 422. API base path is `/v1`, not `/api/v1`.
- **Testcontainers:** fails without a running Docker daemon; check `docker info` first.
