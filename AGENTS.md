# AGENTS.md

Rules for AI coding agents working in this repository. Read this file fully before generating or changing any code. These rules override your defaults. If a task cannot be done without breaking a rule, stop and ask instead of breaking it.

## 1. Stack

- Package manager: **npm** (npm workspaces). Never pnpm or yarn.
- Monorepo: Turborepo 2.x (`tasks` syntax in `turbo.json`)
- Runtime: Node.js (ESM, `"type": "module"`), TypeScript `strict`
- API (`apps/api`): Fastify 5 + `fastify-type-provider-zod`
- Web (`apps/web`): Vite 8 + React 19 + TypeScript (existing UI screens still run through the legacy JavaScript/localStorage bridge in `public/legacy`; migrate them feature by feature)
- Validation and types: Zod 4 (`z.email()`, `z.uuid()`, `z.url()` style APIs)
- Database: PostgreSQL via Prisma 7 (driver adapter `@prisma/adapter-pg`)
- Cache, rate limiting, queues: Redis via `ioredis`, BullMQ for jobs
- Tests: Vitest (+ Testcontainers for API integration tests)
- Quality: ESLint (flat config), Prettier, Husky + lint-staged
- Internal package scope: `@repo/*`

## 2. Repository layout

```
apps/
  api/        Fastify HTTP server (+ BullMQ worker entry point)
  web/        Frontend client
packages/
  contracts/  Zod schemas + inferred types shared by api and web
  db/         Prisma schema, migrations, client factory (used by api only)
  redis/      connection factories, cache helper, queue names (used by api only)
  config/     Zod-validated env for the API side (server + worker)
  logger/     shared Pino setup
  eslint-config/      shared ESLint flat config pieces (if present)
  typescript-config/  shared tsconfig bases
```

### 2.1 `packages/contracts` structure

Zod schemas shared by `api` and `web`. Depends only on `zod`.

```
packages/contracts/src/
  index.ts                 re-exports the public surface (named exports only)
  common/
    error.schema.ts        ErrorResponseSchema  { error: { code, message, details? } }
    pagination.schema.ts   cursor pagination query + page response helpers
    ids.schema.ts          reusable id/date primitives (z.uuid(), z.iso.datetime())
  <feature>/
    <feature>.schema.ts    request + response schemas for one feature
    <feature>.types.ts     z.infer types (optional; may live in the schema file)
```

Conventions:

- One folder per feature, mirroring the API module name (`users` in contracts, `modules/users` in the API).
- Schema names are PascalCase with a `Schema` suffix: `CreateUserBodySchema`, `UserResponseSchema`, `ListUsersQuerySchema`, `UserParamsSchema`.
- Inferred types drop the suffix: `export type CreateUserBody = z.infer<typeof CreateUserBodySchema>`.
- Build variants by composing (`.pick`, `.omit`, `.extend`, `.partial`), not by copy-pasting fields.
- Contracts contain no runtime logic, no I/O, and no imports other than `zod`.

### 2.2 `apps/api/src` structure

```
apps/api/src/
  app.ts                builds the Fastify instance, never calls listen()
  server.ts             HTTP entry point: listen + graceful shutdown only
  worker.ts             job entry point: starts BullMQ workers (separate process)
  plugins/              cross-cutting Fastify plugins
    db.ts               decorates app with the Prisma instance (createPrisma)
    redis.ts            decorates app with Redis connections
    auth.ts
    rate-limit.ts
    swagger.ts          OpenAPI generated from the Zod route schemas
    error-handler.ts    the ONLY place AppError -> HTTP mapping happens
    zod.ts              sets validatorCompiler / serializerCompiler
  modules/<feature>/
    <feature>.routes.ts
    <feature>.service.ts
    <feature>.repository.ts
    <feature>.schemas.ts            API-only schemas (not shared with web)
    <feature>.service.test.ts       unit
    <feature>.routes.int.test.ts    integration
  jobs/
    <job-name>.job.ts               handler: validate payload, call service
    <job-name>.schema.ts            Zod schema for the job payload
  shared/
    errors.ts           AppError and subclasses
    utils/              small pure helpers only
  test/
    helpers/            test app builder, factories, container setup
```

Rules for this structure:

- A module folder contains only its own feature. No cross-feature code inside it.
- Schemas shared with `web` go in `packages/contracts`. Use `<feature>.schemas.ts` in the module ONLY for API-internal shapes (job payloads, internal DTOs, repository filters).
- `shared/` holds error classes and pure utils. No business logic, no I/O, no Fastify or Prisma imports.
- `plugins/` are registered in `app.ts` in a fixed order: zod compilers, config/logger, db, redis, error-handler, auth, rate-limit, swagger, then feature routes under `/v1`.

Inside `apps/web/src`: follow the framework's conventions and the existing structure. API access goes through one client module (see section 12).

## 3. npm and workspace rules

- Install dependencies with workspace flags from the repo root:
  - `npm install <pkg> -w apps/api`
  - `npm install -D <pkg> -w @repo/db`
  - Root-level dev tooling only: `npm install -D <pkg>` (root)
- Run a workspace script with `npm run <script> -w <workspace>`. Run cross-workspace tasks through Turborepo (`npx turbo run <task>` or the root scripts).
- Internal packages are referenced with the version `"*"` (e.g. `"@repo/contracts": "*"`). npm does NOT support the `workspace:*` protocol, so never write it.
- Commit only `package-lock.json`. Never create or commit `pnpm-lock.yaml`, `yarn.lock`, or `pnpm-workspace.yaml`.
- CI and Docker use `npm ci`, not `npm install`.
- The root `package.json` MUST keep the `workspaces` field and the `packageManager` field (Turborepo needs it for npm).
- Do not add a new package or third-party dependency without asking first. When approved, pin to the workspace that actually uses it, not the root.

## 4. Dependency rules (hard)

- `apps/*` may import from `packages/*`. Packages NEVER import from apps.
- `apps/api` and `apps/web` NEVER import from each other. Anything they share goes in `packages/contracts`.
- `apps/web` NEVER imports `@repo/db`, `@repo/redis`, `@repo/config`, or anything server-only.
- `packages/contracts` depends only on `zod`.
- `packages/db`, `packages/redis`, `packages/config`, `packages/logger` do not depend on each other. The API app wires them together.
- These rules are enforced by ESLint (section 15). A lint failure on an import is an architecture violation, not a style nit.

## 5. Before you write any code

1. Read the closest existing code (for API work start with `apps/api/src/modules/users`; for web work, the nearest existing feature) and copy its conventions.
2. Decide which layer each piece of logic belongs to and which package owns each schema or type.
3. Check whether a utility, schema, error class, component, or helper already exists. Reuse it. Do not duplicate.
4. Keep the change small and focused. Do not refactor unrelated code in the same change.
5. Plan the tests alongside the code (section 14).
6. Check the lint rules in section 15 so you do not write code you will have to rewrite.

## 6. API layering inside a module

Dependencies flow one way only:

```
routes → service → repository → Prisma
```

- **Routes** (`*.routes.ts`): declare the URL, the Zod `schema` (body, params, querystring, response), call the service, and shape the HTTP response. NO business logic. NO Prisma calls.
- **Service** (`*.service.ts`): all business rules, caching, orchestration, and transactions. NO knowledge of `req`/`reply`/HTTP status codes. Throw typed `AppError` subclasses.
- **Repository** (`*.repository.ts`): the ONLY place that touches Prisma. Pure data access, no business rules, no caching.
- Build services and repositories with factory functions and pass dependencies as arguments (`createUsersService(repo, redis)`). No global singletons, no heavy DI container.

## 7. Cross-module rules (API)

- Modules talk to each other ONLY through the other module's **service**.
- NEVER import another module's repository, and NEVER query another module's tables directly.
- Avoid circular dependencies between modules. If two modules need each other, extract shared logic into a third module or a package.
- Organize by feature, not by type. NEVER create top-level `controllers/`, `services/`, or `models/` folders.

## 8. Zod and contracts

### 8.1 Core rules

- Every request and response shape is a Zod schema. Public API shapes live in `packages/contracts` so `api` and `web` use the same definition. Schemas used only inside the API stay colocated in the module (`<feature>.schemas.ts`).
- Derive TypeScript types with `z.infer`. NEVER hand-write a type that duplicates a schema.
- Always declare `response` schemas on routes so serialization is validated and fast.
- Validate all external input at the boundary: HTTP, queue job payloads, webhooks, env vars.
- NEVER use `any` or type assertions (`as`) to bypass validation.
- Changing a response or request shape means updating `contracts`, `api`, and `web` in the same change.

### 8.2 Zod 4 usage

- Use the Zod 4 top-level APIs: `z.email()`, `z.uuid()`, `z.url()`, `z.iso.datetime()`. Do not use the deprecated chained forms (`z.string().email()`).
- Use `z.enum([...])` or `z.literal` unions instead of TypeScript `enum`.
- Use `z.coerce.*` only for querystring and path params that arrive as strings (e.g. `z.coerce.number().int().positive()`). Never coerce JSON body fields.
- Make schemas strict where unknown keys are a risk: `z.strictObject({...})` for request bodies. Response schemas strip unknown keys, which is what keeps internal fields from leaking.
- Never expose DB-only or sensitive fields (password hashes, internal flags) in a response schema. Map explicitly in the service or route.
- Use `.safeParse` where failure is expected and handled (webhooks, job payloads). Use `.parse` only when a thrown `ZodError` is the intended outcome and the error handler maps it.
- Add `.meta({ description, example })` to public schemas so Swagger output is useful.

### 8.3 Wiring Zod into Fastify

- `app.ts` (or `plugins/zod.ts`) sets `app.setValidatorCompiler(validatorCompiler)` and `app.setSerializerCompiler(serializerCompiler)` from `fastify-type-provider-zod`.
- Routes use `app.withTypeProvider<ZodTypeProvider>()` so `req.body`, `req.params`, `req.query`, and replies are inferred from the schemas. Do not cast request data.
- Declare responses per status code:

  ```ts
  schema: {
    body: CreateUserBodySchema,
    response: {
      201: UserResponseSchema,
      409: ErrorResponseSchema,
    },
  }
  ```

- Validation errors (`ZodError` / the plugin's validation error) are mapped to `ValidationError` -> 400 in `plugins/error-handler.ts` only, using the standard error shape.
- Reuse `ErrorResponseSchema`, pagination schemas, and id/param schemas from `@repo/contracts/common`. Do not redefine them per module.

### 8.4 Zod beyond HTTP

- Env: the schema lives in `packages/config`; parse once at startup and export the typed result.
- Jobs: each job has a payload schema (`jobs/<name>.schema.ts`); the handler calls `safeParse` first and fails permanently (no retry) on an invalid payload.
- Repository inputs/outputs are plain TypeScript types derived from contracts or Prisma. Do not run Zod inside repositories.
- Web: parse API responses with the contract schemas (section 12).

## 9. Prisma 7 rules

- The Prisma client lives ONLY in `packages/db`. Import it from `@repo/db` and only inside `apps/api`.
- NEVER import from `@prisma/client`. NEVER use `provider = "prisma-client-js"`. The generator is `prisma-client` with an explicit `output`, and `generated/` is gitignored.
- NEVER call `new PrismaClient()` outside `packages/db`. Use `createPrisma(url)` and inject the instance.
- Connection URLs for the CLI live in `packages/db/prisma.config.ts`, not in the datasource block.
- Schema changes: edit `schema.prisma`, then run `npm run migrate:dev -w @repo/db -- --name <change>`. NEVER edit a migration that has been applied or committed. NEVER use `db push` against shared environments.
- Select only the fields you need. Avoid N+1 queries: use `include`/`select`, batch lookups, or `findMany` with `in`.
- Transactions are orchestrated in the service with `db.$transaction`. Repository methods accept an optional transaction client argument so they can participate.
- Add an index for every column used in `where`, `orderBy`, or a foreign key on hot paths.
- Prefer cursor-based pagination for large or growing tables. Never return unbounded lists.
- Use `uuid` string IDs unless a model has a documented reason not to.

## 10. Redis and queues

- Create Redis connections only through `@repo/redis`. Use a dedicated connection for BullMQ (it requires `maxRetriesPerRequest: null`).
- Key format: `<app>:<module>:<entity>:<id>` (e.g. `api:users:user:123`).
- Every cached key MUST have a TTL. Invalidate or update cache in the service on writes.
- Redis is never the source of truth. Anything cached must be reproducible from Postgres.
- Queue names live in `packages/redis` (one constant per queue). Never hard-code queue name strings elsewhere.
- Move slow or retry-prone work (email, image processing, reports, webhooks) to a BullMQ job instead of doing it in the request.
- Jobs MUST be idempotent, configured with retries and backoff, and carry minimal payloads (IDs, not whole objects). Validate the job payload with a Zod schema.
- Job handlers live in `apps/api/src/jobs/` and call services, never inline SQL or business logic. They run in the worker process (`worker.ts`), never inside the HTTP server process.

## 11. Config, errors, logging, HTTP conventions (API)

- NEVER read `process.env` in the API outside `packages/config`. Add new variables to the Zod schema there and to `.env.example`. The app must crash at startup if config is invalid.
- Throw typed errors (`NotFoundError`, `ValidationError`, `ConflictError`, `UnauthorizedError`, all extending `AppError`) from services. Map them to HTTP responses ONLY in `plugins/error-handler.ts`.
- Error response shape: `{ "error": { "code": string, "message": string, "details"?: unknown } }`.
- Never leak stack traces, SQL, or internal messages to clients in production.
- Log with Pino through `@repo/logger` or `req.log`. NEVER use `console.log`. Never log secrets, tokens, passwords, or full request bodies. Include the request ID on every log line.
- Routes are versioned under `/v1`. Use plural nouns for resources, ISO 8601 for dates, and `Idempotency-Key` support on payment and other critical writes.
- Keep the API stateless: no sessions, files, or mutable state in process memory.
- Keep `/healthz` (liveness) and `/readyz` (db + redis reachable) working. Implement graceful shutdown on `SIGTERM` in both `server.ts` and `worker.ts`.
- Never block the event loop with CPU-heavy work. Offload to a worker thread or a job.

## 12. Web app rules (`apps/web`)

- The web app is a pure client of the API. It talks to the backend over HTTP only. It never touches Postgres, Redis, Prisma, or server-only packages.
- All API calls go through a single client module (e.g. `apps/web/src/lib/api-client.ts`). Do not scatter raw `fetch` calls across components.
- Parse API responses with the Zod schemas from `@repo/contracts`. Types for request and response data come from `contracts`, never from hand-written duplicates.
- Handle the standard API error shape (`{ error: { code, message, details? } }`) in one place and surface user-friendly messages.
- Client-side validation is for UX only. The API is the source of truth for validation and business rules. Do not re-implement business logic in the web app.
- Environment variables: only expose values meant to be public using the framework's public-env mechanism. Never put secrets, database URLs, or Redis URLs in web code. Validate web env with Zod inside `apps/web`.
- Follow the framework's conventions and the patterns already in `apps/web`. Do not introduce a new UI library, state library, or data-fetching library without asking.
- Keep components small and typed. No `any`. Handle loading, empty, and error states for every data-driven view.
- Accessibility basics are required: semantic elements, labels for inputs, keyboard operability, alt text.

## 13. TypeScript and style (all apps)

- `strict` mode. No `any`. No non-null assertions (`!`) without a comment explaining why it is safe. Use `unknown` and narrow.
- Use `import type` for type-only imports.
- Named exports only. Default exports are allowed only where the framework or a config file requires them (e.g. framework route/page files).
- Prefer string unions or `z.enum` over TypeScript `enum`.
- API file names are kebab-case with role suffixes: `users.routes.ts`, `users.service.ts`, `users.repository.ts`, `users.schemas.ts`, `*.test.ts`, `*.int.test.ts`. In `apps/web`, follow the framework's naming conventions.
- Async functions must be awaited or explicitly handled (`no-floating-promises` is enforced).
- Comment the _why_, not the _what_.
- Formatting is owned by Prettier. Do not hand-format or fight the formatter.

## 14. Testing (Vitest)

- Every new API service function gets unit tests with a fake or stub repository. No real database in unit tests.
- Every new API route gets at least one integration test (`*.int.test.ts`) using `app.inject()` against real Postgres and Redis from Testcontainers. Do not open real ports.
- Test Zod behavior through the route: invalid body returns 400 with the standard error shape, and a response containing an extra internal field does not leak it.
- Web: test logic-heavy code (hooks, utilities, the API client, form validation) with Vitest. Mock the API at the HTTP boundary, never the database.
- Every bug fix includes a regression test that fails before the fix.
- Tests are deterministic: no real network calls, no reliance on wall-clock time (use fake timers), no shared state between tests.
- Test names describe behavior: `it("returns 404 when the user does not exist")`.
- Do not skip, `.only`, or delete failing tests to make a build pass. Fix the cause.

## 15. Linting (ESLint flat config + Prettier)

ESLint uses the flat config (`eslint.config.js`) with `typescript-eslint` type-aware rules. Prettier owns formatting; ESLint owns correctness and architecture.

### 15.1 Required rules (error level)

- `@typescript-eslint/no-explicit-any`
- `@typescript-eslint/no-floating-promises` and `no-misused-promises`
- `@typescript-eslint/no-non-null-assertion` (a justified, commented exception is allowed)
- `@typescript-eslint/consistent-type-imports` (enforces `import type`)
- `@typescript-eslint/no-unused-vars` (ignore names prefixed with `_`)
- `@typescript-eslint/consistent-type-assertions` with `assertionStyle: "never"` in `apps/api` and `packages/contracts`
- `no-console` (API and packages; the logger package is the only exception)
- `no-restricted-exports` for `default` (with overrides for framework files and config files)
- `no-restricted-syntax` for TypeScript `enum`
- `eqeqeq`, `no-var`, `prefer-const`

### 15.2 Architecture rules via `no-restricted-imports` / `no-restricted-globals`

Scope each block with `files` globs so the rules enforce section 4, 6, 7, 9, 11.

| Scope                                    | Forbidden                                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `apps/web/**`                            | `@repo/db`, `@repo/redis`, `@repo/config`, `fastify*`, `@prisma/*`, `ioredis`, `bullmq`, any `apps/api` path |
| `apps/api/**`                            | any `apps/web` path                                                                                          |
| `packages/**`                            | any `apps/*` path                                                                                            |
| `packages/contracts/**`                  | everything except `zod` and relative imports                                                                 |
| everywhere                               | `@prisma/client`                                                                                             |
| `apps/api/src/modules/*/*.routes.ts`     | `*.repository` imports, `@repo/db`                                                                           |
| `apps/api/src/modules/*/*.service.ts`    | `fastify`, `@repo/db` (repositories receive the client)                                                      |
| `apps/api/src/modules/<a>/**`            | `modules/<b>/*.repository` (cross-module repository import)                                                  |
| `apps/api/src/**` outside `@repo/config` | `process.env` (use `no-restricted-properties` on `process.env`)                                              |
| `apps/api/src/shared/**`                 | `fastify`, `@repo/db`, `@repo/redis`                                                                         |

If a pure ESLint config cannot express a boundary cleanly, ask before adding `eslint-plugin-boundaries` or `eslint-plugin-import` (new dependency rule, section 3).

### 15.3 Zod-related lint conventions

- Forbid deprecated Zod 3 chained forms like `z.string().email()` and `z.string().uuid()` via `no-restricted-syntax` selectors, so only the Zod 4 top-level helpers are used.
- Forbid `.parse()` results being cast with `as`. Rely on `z.infer`.
- Schema exports should follow the `*Schema` naming convention; review catches violations.

### 15.4 Workflow

- `npm run lint` runs ESLint across the repo through Turborepo. `npm run lint:fix` may autofix safe issues.
- `npx lint-staged` runs on pre-commit: ESLint `--fix` then Prettier on staged `*.{ts,tsx,js}`, Prettier on `*.{json,md,yml}`.
- Fix the code, not the rule. Do not weaken or disable rules to make a build pass. Inline `eslint-disable` requires a one-line justification and the narrowest possible scope (`eslint-disable-next-line <rule> -- <reason>`).
- Do not edit `eslint.config.js` unless the task is explicitly about lint config. If a rule seems wrong for the task, stop and ask.
- Lint must pass with zero warnings in CI (`--max-warnings 0`).

## 16. Tooling and git

- Run tasks through the root npm scripts or Turborepo (`npx turbo run <task>`). Respect `turbo.json` task dependencies (e.g. `^db:generate` before build, typecheck, and test).
- Husky hooks use npm tooling: `npx lint-staged` on pre-commit, `npx turbo run typecheck test --affected` on pre-push.
- NEVER bypass hooks (`--no-verify`). NEVER edit `.husky/*`, `eslint.config.js`, or `turbo.json` to silence a failure unless the task is explicitly about them.
- Do not disable ESLint rules inline (`eslint-disable`) without a one-line justification.
- Commit messages follow Conventional Commits (`feat(users): add email verification`, `feat(web): add login form`).
- NEVER commit `.env`, secrets, `generated/`, `dist/`, `.next/`/build output, or `coverage/`.
- Docker builds for an app use `npx turbo prune <app> --docker` and `npm ci`.

## 17. Recipes

### Add a new API feature module

1. Add or update the Prisma model in `packages/db/prisma/schema.prisma` and create a migration (section 9).
2. Add Zod schemas and inferred types to `packages/contracts/src/<feature>/` and export them from its `index.ts` (section 2.1, 8).
3. Create `apps/api/src/modules/<feature>/` with `routes`, `service`, and `repository` files following the `users` module. Add `<feature>.schemas.ts` only for API-internal shapes.
4. Register the routes in `app.ts` under `/v1`, using the Zod type provider and per-status `response` schemas.
5. Write unit tests for the service and an integration test for the routes (including an invalid-body case).
6. If the feature needs slow or retryable work, add a queue name in `packages/redis`, a payload schema and handler in `apps/api/src/jobs/`.
7. Add any new env vars to `packages/config` and `.env.example`.
8. Run `npm run lint` and the other Definition of Done checks.

### Add a new Zod schema

1. Decide ownership: shared with web -> `packages/contracts/src/<feature>/`; API-only -> `modules/<feature>/<feature>.schemas.ts`.
2. Name it `<Thing>Schema`, export `z.infer` type as `<Thing>`.
3. Use Zod 4 helpers (`z.email()`, `z.uuid()`), compose with `.pick/.omit/.extend`.
4. Use it on the route (`body`, `params`, `querystring`, `response`) or in the job handler.
5. Update `web` if the shape is public, in the same change.

### Expose a feature in the web app

1. Make sure the API route and the `contracts` schemas exist first.
2. Add the call to the API client module, parsing the response with the contract schema.
3. Build the UI following existing patterns, with loading, empty, and error states.
4. Add tests for non-trivial logic.
5. Run the Definition of Done checks across the whole repo, not just `apps/web`.

## 18. Definition of done

Run these from the repo root and fix everything before declaring the work finished:

```bash
npm run db:generate      # after any Prisma schema change
npm run lint             # zero errors, zero warnings
npm run typecheck
npm test
npm run test:int         # when API routes, repositories, or jobs changed
npm run build
```

In your final message, state which commands you ran and their results. If you could not run something, say so explicitly rather than implying it passed.

## 19. Never do this

- Using pnpm or yarn, writing `workspace:*`, or committing a lockfile other than `package-lock.json`.
- Business logic in routes, or Prisma calls outside repositories.
- Importing another module's repository or tables.
- `apps/web` importing from `apps/api` or any server-only package, or `apps/api` importing from `apps/web`.
- `new PrismaClient()` outside `packages/db`, or any import from `@prisma/client`.
- Reading `process.env` in the API outside `packages/config`.
- Duplicating a contract type by hand instead of using `@repo/contracts`.
- Redefining shared schemas (errors, pagination, ids) inside a module.
- Using Zod 3 chained forms (`z.string().email()`) or casting parsed data with `as`.
- Disabling or weakening ESLint rules, or editing `eslint.config.js`, to get a green build.
- `console.log`, `any`, unvalidated external input, unbounded queries, cache keys without a TTL.
- Heavy synchronous work inside request handlers.
- Adding dependencies, packages, or architecture changes without asking.
- Inventing APIs. If you are unsure how an installed library works (Prisma 7, Zod 4, Fastify 5, BullMQ, Vitest, ESLint flat config, the web framework), read the installed version's types or docs instead of guessing from memory of older versions.

## 20. Project-specific notes (Clickworker ATS)

These notes describe the current implementation; they do not relax any rule above.

- **Project docs:** `README.md` (setup, scripts, Docker, tests), `MEMORYS.md` (decisions,
  business rules, remaining work), `docs/API.md` (endpoint reference and conventions).
- **Feature modules:** `admin`, `applications`, `ats`, `audit`, `auth`, `bookmarks`,
  `chat`, `companies`, `health`, `jobs`, `meta`, `payouts`, `purchases`, `resumes`,
  `uploads`, `users`. Shared schemas live in the matching `packages/contracts/src/<feature>/`
  folder and are re-exported from its `index.ts` and the package root.
- **Contracts style in this repo:** schema exports use the `*Schema` suffix; inferred types
  keep their existing public names (`JobDto`, `ResumeDto`, `AuthResponse`, `ApiErrorBody`,
  `Paginated<T>`, etc.). Import extensions are `.js` (NodeNext ESM) — rebuild
  `@repo/contracts` after editing it.
- **Errors:** `ValidationError` maps to HTTP **400** with code `VALIDATION_ERROR` and
  `details.issues`. Error envelope is
  `{ error: { code, message, details?, requestId } }`.
- **Idempotency:** `Idempotency-Key` header on `POST /v1/purchases/free`,
  `POST /v1/purchases/khqr`, and `POST /v1/payouts`. Replays by the same actor for the
  same target return the existing record; reuse for another actor/target returns
  `409 IDEMPOTENCY_KEY_CONFLICT`.
- **Locking:** employer bookmark (`POST` only), ATS add/move, resume file downloads, and
  chat thread creation require an active `PAID`/`FREE` unlock for that resume.
  `DELETE /resumes/:id/bookmark` stays idempotent without a lock check; admins bypass
  lock checks.
- **ATS scope:** unique `scopeKey = ${employerId}:${resumeId}:${jobId ?? 'none'}`;
  create/update onto an occupied scope returns `409 CANDIDATE_EXISTS`; `HIRED` marks the
  resume hired and blocks employer deletion; stage edits sync the linked application.
- **Admin suspension:** `AdminService.updateUser` runs `users.adminUpdate`,
  `auth.revokeAllSessions`, `jobs.unpublishAllByEmployer`, and
  `resumes.unpublishAllByOwner` in one transaction when setting `SUSPENDED`.
- **Tests:** API unit tests live beside services as `*.service.test.ts`; integration tests
  are `*.int.test.ts` and use Testcontainers Postgres + Redis via
  `vitest.int.config.ts` / `vitest.int.global-setup.ts` (`npm run test:int -w @repo/api`).
  Unit tests run with `npm test`; web unit tests live in `apps/web/src/**/*.test.ts`
  (Vitest, node env) and also run under root `npm test`; `npm test -w @repo/web` runs web only.
- **Docker:** `apps/api/Dockerfile` uses `turbo prune @repo/api --docker` then `npm ci`,
  builds `@repo/api` and its workspace dependencies, and runs `dist/server.js` with a
  `/healthz` check. Run the worker separately with `dist/worker.js`.
- **Git hooks:** `.husky/pre-commit` runs `npx lint-staged`; `.husky/pre-push` runs
  `npx turbo run typecheck test --affected`. run `npm install` or
  `npm run prepare` to activate Husky after cloning.
- **Environment:** all API variables are documented in root `.env.example` and validated
  in `packages/config`; never add ad-hoc env reads elsewhere.
- **Web auth/session:** `apps/web/src/auth/` + `src/lib/api.ts` own API login, register,
  demo login, logout, refresh-cookie restore (access token in memory only), and profile
  completion. Legacy `currentUser` is mapped from `ApiUser`; other screens and their
  profile edit forms still use the legacy localStorage bridge. Forgot password and QR
  login show unavailable messages until API endpoints exist. Web env `VITE_API_URL`
  (default `http://localhost:4000/v1`) is validated in `apps/web/src/lib/env.ts`.
- **Web jobs slice:** `apps/web/src/jobs/` (store, bridge, formatting) and the React
  components `Jobs.tsx`, `JobSplit.tsx`, `JobModal.tsx`, `CompanyModal.tsx` and
  `PostJobModal.tsx` own the job board, saved jobs, companies, Easy Apply and employer
  posting through `/v1/jobs`, `/v1/applications`, `/v1/resumes` and `/v1/companies`. Legacy
  `jobsData`/`savedJobIds`/`myApplications` arrays are read-only snapshots fed by the jobs
  bridge; `cw_view_jobs`/`cw_view_talent` remain UI-only localStorage keys. Cover images
  and the 24-hour job refresh are deferred.
- **Known gaps:** non-auth screens still use legacy localStorage; email queue has no
  handler; the S3 driver is unit-tested with a mocked AWS SDK but not against live S3.

## 21. Code comments

- Always add comments that explain how the code works.
- Put a short docstring or header comment on every function, class, and module
  describing what it does, its inputs, and its return value.
- Comment non-obvious logic, algorithms, and workarounds inside the code, and
  explain _why_ it's done that way, not just what the line does.
- Keep comments accurate: when you change code, update its comments in the same edit.
- Don't add comments that merely repeat the code (e.g. `i += 1  # add one to i`).
