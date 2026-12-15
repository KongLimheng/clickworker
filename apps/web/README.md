# Clickworker ATS Web (Vite + React + TypeScript)

Frontend of the Clickworker ATS monorepo. It currently runs on seeded legacy
JavaScript + localStorage; the API in `apps/api` is the migration target.

## Run from the repo root

```bash
npm install
npm run dev:web
```

The app is served at http://localhost:5173.

See the root `README.md`, `AGENTS.md`, and `MEMORYS.md` for the monorepo setup,
backend commands, and migration plan.

## Structure

- `src/components/` page sections as TSX; `HeroSlider.tsx` is fully React + TypeScript
- `src/legacy/` loads the original scripts and runs inline handlers
- `public/legacy/` original JavaScript (not type-checked yet)
- `public/assets/` images

## Migration status

Done: Vite setup, markup as TSX, hero slider as a typed React component.
Not done: the other features still use JavaScript and change the DOM directly.

While a section still depends on legacy code, keep its TSX static (no state):
a re-render can overwrite what the legacy code changed. Convert the markup and
its script together, one feature at a time. Refresh the browser after edits.

A typed API client scaffold lives in `src/lib/api.ts`; it is not wired into the
legacy screens yet.

## Next

1. Move auth + session state to the API (`/v1/auth`).
2. Move job board, saved jobs, and applications to the API.
3. Move talent board, resume files, unlocks, chat, payouts, and admin approvals.
