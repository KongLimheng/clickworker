---
name: clickworker-web
description: Work on the Clickworker ATS Vite 8 + React 19 frontend and migrate legacy localStorage screens to the typed /v1 API client. Use when changing apps/web, legacy bridge scripts, React components, or wiring UI features to the backend.
---

# Clickworker Web & Migration Guide

Read `AGENTS.md` §12 and `apps/web/README.md` before changing the web app.

## Current architecture

- `apps/web/` is Vite 8 + React 19 + TypeScript.
- The shell is `src/App.tsx`. Most page sections are still **static TSX shells** whose behavior lives in legacy JavaScript under `public/legacy/`, loaded by `src/legacy/loadLegacy` and exposed as globals (`public/legacy/bridge.js`).
- `HeroSlider.tsx` is already a fully typed React component; other screens still manipulate the DOM and use `localStorage`.
- `src/lib/api.ts` is the typed `ClickworkerApi` client (responses parsed with `@repo/contracts`, `ApiError`/`ApiContractError`/`ApiNetworkError`, refresh-on-401 retry, base URL from validated `VITE_API_URL` default `http://localhost:4000/v1`).
- Auth/session is already wired to the API: `src/auth/session.ts` (in-memory access token, `/auth/refresh` cookie restore), `legacy-bridge.ts` (`window.cwAuthBridge`, `window.cwApplyAuthSession`), `legacy-user.ts` (`ApiUser` -> legacy `currentUser`), `errors.ts`, `useSession.ts`. The remaining screens are still legacy localStorage; profile edit forms in those screens are not migrated yet.

## Rules for legacy/React coexistence

- While a section still depends on legacy code, keep its TSX static (no React state) so re-renders do not overwrite legacy DOM changes.
- Convert one feature at a time: move its markup and its legacy script together into typed React, then refresh the browser.
- Do not add a new UI/state/data-fetching dependency without asking first (see `AGENTS.md` §3).

## Wiring a feature to the API

1. Use an existing route from `docs/API.md` and its schemas/types from `@repo/contracts`; do not hand-write duplicate request/response types.
2. Route all HTTP calls through `apps/web/src/lib/api.ts`. Add methods to `ClickworkerApi` using contract response schemas to parse responses; do not scatter raw `fetch` calls.
3. Handle the standard error envelope (`{ error: { code, message, details?, requestId } }`) in one place (`ApiError`) and surface friendly messages.
4. Web is a pure API client: never import `@repo/db`, `@repo/redis`, `@repo/config`, `fastify*`, `@prisma/*`, `ioredis`, `bullmq`, or anything from `apps/api`. Anything shared belongs in `@repo/contracts`.
5. Client-side validation is UX only; the API is the source of truth for business rules. Keep components small/typed, no `any`, and handle loading, empty, and error states. Use semantic elements, labels, keyboard operability, and alt text.
6. Only expose public env vars with Vite's `VITE_` prefix; validate web env inside `apps/web`. Never put secrets or server URLs in web code.
7. Add Vitest tests for logic-heavy hooks, utilities, API client behavior, and form validation. Mock at the HTTP boundary (or use a fake `SessionApi` for session logic). Web tests live in `apps/web/src/**/*.test.ts` and run with `npm test -w @repo/web` (node env, no jsdom).

## Migration order

1. ~~Auth + session state (`/v1/auth`, access token + refresh cookie)~~ — done.
2. Job board, saved jobs, and applications (next).
3. Talent board, resume files, unlocks/purchases, chat.
4. Payouts, company profile, admin approvals/suspension.

## Checks

Run from the repo root: `npm run lint`, `npm run typecheck`, `npm run build` (and the full Definition of Done in `AGENTS.md` for cross-cutting changes). Remember `@repo/contracts` must be rebuilt after editing contracts.
