# Clickworker ATS Web (Vite + React + TypeScript)

Frontend of the Clickworker ATS monorepo. Auth and session state now use the
Fastify API in `apps/api`; the remaining screens still run on legacy
JavaScript + localStorage and are being migrated one feature at a time.

## Run from the repo root

```bash
npm install
npm run dev:web
```

The app is served at http://localhost:5173 and expects the API at
http://localhost:4000/v1 (start it with `npm run dev:api`).

## Environment

Vite exposes only `VITE_` variables. Copy `apps/web/.env.example` to
`apps/web/.env` to override the default:

```bash
VITE_API_URL=http://localhost:4000/v1
```

`src/lib/env.ts` validates it with Zod and fails fast when the URL is malformed.

## Structure

- `src/components/` page sections as TSX; `HeroSlider.tsx` is fully React + TypeScript
- `src/legacy/` loads the original scripts and runs inline handlers
- `src/lib/api.ts` typed `ClickworkerApi` client (every response parsed with `@repo/contracts`, refresh on 401)
- `src/auth/` API-backed session store, legacy user mapping, auth bridge, error messages and `useSession`
- `src/test/` shared fixtures for web unit tests
- `public/legacy/` original JavaScript (not type-checked yet)
- `public/assets/` images

## Auth and session

- `session.ts` restores the HttpOnly `cw_refresh` cookie through
  `POST /auth/refresh` on startup. The short-lived access token stays in memory only.
- Login, demo login, registration, logout, post-register profile completion and
  employer logo upload go through `api.ts`; nothing writes session state to localStorage
  anymore (the stale `cw_session_v1` key is cleared on boot).
- `legacy-bridge.ts` exposes async functions on `window.cwAuthBridge` for the legacy
  modal and maps `ApiUser` to the legacy `currentUser` shape via
  `window.cwApplyAuthSession`.
- Forgot password and QR login have no API endpoints yet, so those controls show an
  honest "not available yet" message instead of a simulated flow.

## Tests

```bash
npm test -w @repo/web        # single run
npm run test:watch -w @repo/web
```

Vitest runs in a Node environment. Tests mock `fetch` at the HTTP boundary or use a
fake `SessionApi`; they cover API schema parsing/errors/refresh, session restore and
lifecycle, legacy user mapping, and auth error messages.

## Migration status

Done: Vite setup, markup as TSX, hero slider as a typed React component, and the
auth/session cutover to `/v1/auth` + `/v1/users` with web unit tests.
Not done: job board, saved jobs, applications, talent board, resumes, unlocks/chat,
payouts, and admin screens still use legacy JavaScript and localStorage; profile edit
forms in those screens still mutate the local legacy copy until their feature is
migrated.

While a section still depends on legacy code, keep its TSX static (no state):
a re-render can overwrite what the legacy code changed. Convert the markup and
its script together, one feature at a time. Refresh the browser after edits.

## Next

1. Move job board, saved jobs, and applications to the API.
2. Move talent board, resume files, unlocks, chat, payouts, and admin approvals.
