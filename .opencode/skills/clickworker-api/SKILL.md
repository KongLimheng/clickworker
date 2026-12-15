---
name: clickworker-api
description: Add or change Clickworker ATS API behavior in this Turborepo (Fastify 5, Prisma 7, Zod 4, BullMQ, Redis). Use for new or modified endpoints, contracts, services, repositories, Prisma models/migrations, jobs, or API tests.
---

# Clickworker API Workflow

Use this skill together with `AGENTS.md` (hard rules) and `docs/API.md` (existing endpoints). If anything here conflicts with `AGENTS.md`, `AGENTS.md` wins.

## Ownership map

| Concern                               | Location                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| Shared request/response schemas/types | `packages/contracts/src/<feature>/<feature>.schema.ts` (re-export via index) |
| Public API endpoint                   | `apps/api/src/modules/<feature>/<feature>.routes.ts`                         |
| Business rules, caching, transactions | `apps/api/src/modules/<feature>/<feature>.service.ts`                        |
| Prisma queries only                   | `apps/api/src/modules/<feature>/<feature>.repository.ts`                     |
| Service wiring / lazy cycle bridges   | `apps/api/src/container.ts`                                                  |
| Route registration                    | `apps/api/src/app.ts` (`/v1` prefix)                                         |
| DB schema/migrations/seed             | `packages/db/prisma/` + `packages/db/src/`                                   |
| Background jobs                       | `apps/api/src/jobs/` with `<name>.schema.ts`                                 |
| Env validation                        | `packages/config` + root `.env.example`                                      |

## Workflow

1. **Check existing behavior first.** Read `docs/API.md`, `MEMORYS.md`, the closest module (e.g. `users`, `purchases`, `jobs`), and `packages/contracts/src/domain.ts` / `helpers.ts`.
2. **Update contracts before implementation.** Export `<Thing>Schema` names and inferred types (`z.infer`, kept public names like `JobDto`, `ApiErrorBody`). Use Zod 4 top-level helpers (`z.email()`, `z.uuid()`, `z.url()`, `z.iso.datetime()`), `z.strictObject` for request bodies, and compose with `.pick/.omit/.extend`. Contracts import only `zod` and relative files; keep `.js` extensions for NodeNext ESM.
3. **Rebuild contracts after editing** so dependents see updated types: `npm run build -w @repo/contracts` (or run the full Turbo task).
4. **DB changes:** edit `packages/db/prisma/schema.prisma`, run `npm run db:generate`, create a migration with `npm run migrate:dev -w @repo/db -- --name <change>`. Never edit an applied migration. Use UUID string IDs, index `where`/`orderBy`/foreign-key columns, avoid unbounded lists, and never import the Prisma client outside `packages/db`.
5. **Implement the module in one direction:** `routes → service → repository → Prisma`.
   - Routes declare `body`/`params`/`querystring`/per-status `response` schemas, use `app.withTypeProvider<ZodTypeProvider>()`, and contain no business logic or Prisma calls.
   - Services own rules, transactions, cache invalidation, and throw typed `AppError` subclasses from `shared/errors.ts`. No Fastify `req`/`reply` or HTTP status logic.
   - Repositories are the only Prisma callers; accept an optional transaction client when a service coordinates a transaction.
   - Modules talk to other modules only through their services. Never import another module's repository. Wire services in `container.ts`; use lazy bridges there for existing cycles (`purchases ↔ resumes`, `applications ↔ ats`).
6. **Jobs and Redis:** queue names live in `@repo/redis`; payloads have Zod schemas and handlers call `safeParse`, failing permanently with `UnrecoverableError` on invalid payloads. Cache keys use `api:<module>:<entity>:<id>` and always have a TTL. New env vars go in `packages/config` and root `.env.example`.
7. **Add tests with the change.**
   - Service unit test beside the service: `<feature>.service.test.ts` using `fake<T>()` from `src/test/helpers/fakes.ts` and typed `vi.fn`. No real DB.
   - Route integration test: `<feature>.routes.int.test.ts` using `app.inject()` with helpers in `src/test/helpers/int-app.ts`. Cover a 400 validation case, response stripping of internal fields, auth/ownership, and conflict/lock paths where relevant.
   - Any bug fix needs a regression test that fails before the fix.
8. **Update docs when behavior changes:** `docs/API.md`, `MEMORYS.md`, and root `README.md` if setup/scripts changed.
9. **Run the Definition of Done from the repo root:** `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:int`, `npm run build`. State exactly what you ran and the results.

## Guardrails and invariants

- Validation failures map to HTTP **400** `VALIDATION_ERROR` with `details.issues`; error envelope is `{ error: { code, message, details?, requestId } }`. Mapping happens only in `plugins/error-handler.ts`.
- Every route has a response schema; response serialization strips unknown/internal fields.
- List endpoints use `?page=&limit=` (limit 1–100) and return `{ data, meta: { page, limit, total, totalPages } }`.
- `Idempotency-Key` is route-level (`idempotencyKeyHeaderSchema`) on `POST /v1/purchases/free`, `POST /v1/purchases/khqr`, and `POST /v1/payouts`; same actor + target replays, reuse for another actor/target is `409 IDEMPOTENCY_KEY_CONFLICT`.
- ATS scope uniqueness: `scopeKey = ${employerId}:${resumeId}:${jobId ?? 'none'}`; occupied target scope returns `409 CANDIDATE_EXISTS`.
- Admin suspension is one transaction spanning `users`, `auth`, `jobs`, and `resumes` services.
- ESLint forbids `any`, `as` casts (including tests in `apps/api`), floating/misused promises, `console`, default exports outside allowed files, TS enums, deprecated Zod 3 chained helpers, and `process.env` outside `packages/config`. Do not weaken rules.
- Existing modules: `admin`, `applications`, `ats`, `audit`, `auth`, `bookmarks`, `chat`, `companies`, `health`, `jobs`, `meta`, `payouts`, `purchases`, `resumes`, `uploads`, `users`.

See `references/module-checklist.md` for a copyable end-to-end checklist.
