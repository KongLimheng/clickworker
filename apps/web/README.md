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
- `src/jobs/` API-backed jobs store, format/snapshot helpers, legacy jobs bridge and share dialog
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

## Jobs, saved jobs and Easy Apply

- `src/jobs/store.ts` loads `/v1/jobs`, `/v1/jobs/saved`, `/v1/applications/mine`, `/v1/resumes/mine` and `/v1/companies` through the typed API client. The React components `Jobs.tsx`, `JobSplit.tsx`, `JobModal.tsx`, `CompanyModal.tsx` and `PostJobModal.tsx` own the job board, saved bookmarks, company profile, Easy Apply and employer posting.
- Easy Apply asks guests to log in or register as a Job Seeker, then lists the seeker's own resumes from `api.resumes.mine()` and submits `POST /v1/jobs/:id/apply`. The route stays SEEKER-only.
- `src/jobs/bridge.ts` exposes `openJobModal`, `openJobSplit`, `openCompany`, `openPostJobModal`, `filterJobs` and `toggleSaveJob` for remaining legacy screens, pushes read-only snapshots into legacy globals and emits `cw-jobs-updated` so Header/Portal/Dashboard counts stay in sync until Slice 5.
- `cw_view_jobs` and `cw_view_talent` remain UI-only localStorage state; jobs, saved IDs and applications are no longer stored there. Cover-picture upload and the 24-hour job refresh stay out of scope for this slice.

## Tests

```bash
npm test -w @repo/web        # single run
npm run test:watch -w @repo/web
```

Vitest runs in a Node environment. Tests mock `fetch` at the HTTP boundary or use a
fake `SessionApi`; they cover API schema parsing/errors/refresh, session restore and
lifecycle, legacy user mapping, auth error messages, and the jobs/companies/remove API client methods.

## Migration status

Done: Vite setup, markup as TSX, hero slider as a typed React component, the auth/session
cutover to `/v1/auth` + `/v1/users`, and Slice 1 (Job Board, Saved Jobs, Companies, Easy
Apply and employer job posting) wired to `/v1/jobs`, `/v1/applications`, `/v1/resumes`
and `/v1/companies` with web unit tests.
Not done: talent board, resumes, unlocks/chat, payouts, admin screens, and the legacy
portal/dashboard job management screens still use legacy JavaScript/localStorage until
later slices; profile edit forms still mutate a local legacy copy until migrated.

While a section still depends on legacy code, keep its TSX static (no state):
a re-render can overwrite what the legacy code changed. Convert the markup and
its script together, one feature at a time. Refresh the browser after edits.

## Next

1. Move talent board, resume files, unlocks, chat, payouts, and admin approvals.
