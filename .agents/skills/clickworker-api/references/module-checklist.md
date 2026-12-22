# API Feature Checklist

Use this when adding a new feature module or extending an existing endpoint.

## Contracts

- [ ] Schema file lives in `packages/contracts/src/<feature>/<feature>.schema.ts`.
- [ ] Exported from `packages/contracts/src/index.ts` (and feature `index.ts` if present).
- [ ] Exports use `*Schema` suffix; inferred types use `z.infer<typeof ...>`.
- [ ] Request bodies use `z.strictObject`; response schemas do not include internal/DB-only fields.
- [ ] Zod 4 helpers only: `z.email()`, `z.uuid()`, `z.url()`, `z.iso.datetime()`.
- [ ] Import extensions are `.js`.
- [ ] Public schemas have `.meta({ description, example })` where useful for Swagger.

## Database

- [ ] Model added/updated in `packages/db/prisma/schema.prisma` with UUID ID.
- [ ] Indexes added for foreign keys and hot `where`/`orderBy` columns.
- [ ] Migration created (never edit applied migrations): `npm run migrate:dev -w @repo/db -- --name <change>`.
- [ ] Client regenerated: `npm run db:generate`.

## Module

- [ ] Files under `apps/api/src/modules/<feature>/`: routes, service, repository (+ serializer/schemas only if needed).
- [ ] Route schemas declared for body/params/querystring and every response status.
- [ ] Service wired in `container.ts`; routes registered in `app.ts` under `/v1`.
- [ ] Service throws `AppError` subclasses; error mapping only in `plugins/error-handler.ts`.
- [ ] No cross-module repository imports; cross-module calls go through services.
- [ ] Transactions orchestrated in service; repository accepts optional tx client.
- [ ] Cache keys have TTL and are invalidated on writes (if caching used).
- [ ] Slow/retryable work moved to a BullMQ job with payload Zod schema.

## Tests

- [ ] `*.service.test.ts` with `fake<T>()` stubs for every new service behavior.
- [ ] `*.routes.int.test.ts` with `app.inject()`:
  - [ ] happy path
  - [ ] invalid body returns 400 standard error envelope
  - [ ] extra internal field does not leak
  - [ ] auth/ownership/conflict/lock paths as applicable
- [ ] Bug fixes include a failing-before-fix regression test.

## Docs and checks

- [ ] `docs/API.md` updated for new/changed endpoints and error codes.
- [ ] `MEMORYS.md` updated for decisions/business rules.
- [ ] `.env.example` + `packages/config` updated for new env vars.
- [ ] `npm run db:generate && npm run lint && npm run typecheck && npm test && npm run test:int && npm run build`.

## Common pitfalls

- `import type` is mandatory for type-only imports (`consistent-type-imports`).
- No `as` assertions in `apps/api` or `packages/contracts`, including tests; use `fake<T>()` and typed mocks.
- No `process.env` outside `packages/config` in API code (Prisma CLI config and seed are exceptions).
- Rebuild `@repo/contracts` before typechecking API/web after contract edits.
- Validation errors are **400**, not 422. API base path is `/v1`, not `/api/v1`.
