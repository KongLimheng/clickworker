# Legacy JS → React + TypeScript migration inventory

Snapshot: `apps/web/public/legacy` at `origin/main` `2f0ee2c` (26 classic scripts, ~5,900 lines).
Legacy scripts are still loaded sequentially by `src/legacy/loadLegacy.ts` and share one global
scope; React components render static shells with legacy-populated element IDs. The API client
and `@repo/contracts` are the source of truth for migrated flows.

## Inventory

| Order | Legacy file(s)                                                                                                                                                            | Responsibility                                                                                | Current callers / React overlap                                                                              | Notes                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| 1     | `core/ui-helpers.js`                                                                                                                                                      | `showToast`, `toggleMobileMenu` globals                                                       | Every legacy script + Header/ToastContainer                                                                  | **Delivered slice**: typed `src/ui/toasts.ts` + React `ToastContainer`; legacy DOM toast writing removed.       |
| 2     | `features/company-gallery.js`, `features/photo-lightbox.js`                                                                                                               | Home company gallery cards and lightbox                                                       | Legacy home rendering; React `Leadership`/`HeroSlider`/`LightboxModal`                                       | **Delivered slice**: typed `src/ui/gallery.ts` + React `Leadership`, `LightboxModal`, `HeroSlider`.             |
| 3     | `features/ai-generator.js`                                                                                                                                                | Job description templates/formatting, optional AI endpoint, `buildTemplateJD`                 | React `PostJobModal` uses `window.buildTemplateJD`; legacy dashboard/new-job form                            | Move pure templates + formatter to typed module; adapt React first, keep global bridge during transition.       |
| 4     | `features/company-logo.js`                                                                                                                                                | Logo image crop/compress and company logo upload                                              | `CompanyLogoInput` React file input; auth/account-settings legacy screens                                    | Extract pure image/file helpers into TS, then replace legacy preview/upload handlers.                           |
| 5     | `features/documents.js`                                                                                                                                                   | Invoice, receipt and payout PDF generation                                                    | Legacy dashboard PDF buttons; `legalPdf`/`AttachmentsCv` React PDF patterns                                  | Typed PDF builders in TS; remove legacy document helpers after dashboard migration.                             |
| 6     | `features/auth.js`, `features/shared-ui.js`, `features/account-settings.js`                                                                                               | Auth screens/QR placeholder, language switch, share dialog, hash deep links, profile settings | React `AuthModal`/`CompanyLogoInput` shells, `auth`/`jobs` bridges, React `ShareDialog` for jobs             | Migrate auth form logic and settings to React while keeping `cwAuthBridge` and hash links working.              |
| 7     | `features/talent-board.js`, `features/resume-sales.js`, `features/profile-modal.js`                                                                                       | Talent board, resume details/payments, pricing/quote UI, resume cards                         | React `Talent`/`PayModal`/`ResumeDetailModal` shells; ERD bridge                                             | Largest UI surface; split into resume detail, payment modal and talent list slices.                             |
| 8     | `features/resume-form.js`, `features/resume-import.js`, `features/attachments-cv.js`, `features/ats-pipeline.js`, `features/candidate-portal.js`, `features/dashboard.js` | Resume builder/AI/CV PDF/import, ATS pipeline, seeker portal, admin/employer dashboard        | React `ResumeModal`/`AtsEmployer`/`ApplicationsDrawer`/`DashRoot` shells; `resume`/`jobs`/`chat`/ERD bridges | Migrate by screen; dashboard/documents depend on earlier pure helpers.                                          |
| 9     | `core/storage-state.js`, `core/sync-logos.js`, `data/logo.js`, `data/sectors.js`, `data/sample-data.js`, `data/demo-accounts.js`, `bridge.js`, `main.js`                  | Legacy localStorage state, generated demo sample data, bootstrap globals                      | API bridges replace jobs/chat/ERD snapshots; demo rows still feed legacy screens                             | Remove legacy localStorage/demo data after screens consume API/React state; keep seed fixtures outside runtime. |

## Migration rules

- One vertical slice per branch/PR from `origin/main`; no giant rewrite.
- Keep `window.cwAuthBridge`, `cwJobsBridge`, `cwChatBridge`, `cwResumeBridge`, `cwErdBridge`,
  `cwFilesBridge` and legacy hash links working until their screens are migrated.
- Pure logic goes in typed `src/` modules with unit tests; legacy call sites are updated or
  removed in the same slice.
- API-backed data only; do not add new localStorage data stores.
- For each slice: lint (0 warnings), typecheck, tests, build, and browser smoke on affected screens.

## Slice 1 delivered

`core/ui-helpers.js` → `src/ui/toasts.ts` + React `ToastContainer` + `installLegacyUiHelpers()`.
Legacy `showToast` and `toggleMobileMenu` remain available as globals backed by typed code;
the old DOM toast builder and the script entry were removed.

## Slice 2 delivered

`features/company-gallery.js` + `features/photo-lightbox.js` → `src/ui/gallery.ts` + React
`Leadership` gallery grid/tabs, `LightboxModal` (with Escape/Arrow keys, backdrop close and image
fallback), and `HeroSlider` reading `COMPANY_PHOTOS` directly. Shared `authMode`/`authRole` state
moved to `features/auth.js`; legacy globals remain installed via `installLegacyGalleryHelpers()`,
and both legacy scripts were removed.
