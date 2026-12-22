---
name: clickworker-domain
description: Clickworker ATS business rules and invariants for resume pricing, unlocks/purchases, payouts, resume and job lifecycle, ATS pipeline, applications, bookmarks, chat, admin suspension, and uploads. Use when implementing, reviewing, or testing domain behavior.
---

# Clickworker ATS Domain Rules

Canonical constants and pure helpers live in `packages/contracts/src/domain.ts` and `packages/contracts/src/helpers.ts`. Broader rationale is in `MEMORYS.md`; endpoint details are in `docs/API.md`. If a requirement changes, update contracts, API, docs, and tests together.

## Resume pricing

Formula (USD, computed from resume fields):

- Base `$1`
- Role weight: entry `0`, specialist `3`, manager `5`, executive `8`
- Sector weight: `SECTOR_PRICE_WEIGHT` (default `1`)
- Experience: `min(8, years * 0.55)`
- Skills: `min(3, skillCount * 0.25)`
- Languages: `min(3, max(0, languageCount - 1))`
- Round to nearest `$0.50`, clamp to `$1–$25`

Revenue split: resume owner receives `OWNER_SHARE_PERCENT` (default `70%`) of paid unlock revenue; the rest is platform revenue.

## Unlocks, purchases, and idempotency

- Employers get `FREE_EMPLOYER_RESUMES` (default `5`) free unlocks; free unlock activates immediately.
- Paid KHQR unlock creates a `PENDING` purchase with `activeKey = pending:${employerId}:${resumeId}`, payment reference `CW-<resume suffix>-<employer suffix>`, and payment instructions.
- When `PAYMENTS_AUTO_VERIFY=true` (dev), paid KHQR creates and activates immediately (`PAID`, `verifiedAt` set, `activeKey` cleared). Otherwise employer/admin confirms or admin verifies; only `PENDING` purchases can be confirmed/cancelled; refund clears `activeKey` and rejects double refund.
- `Idempotency-Key` header is accepted on `POST /v1/purchases/free`, `POST /v1/purchases/khqr`, `POST /v1/payouts` (optional, 1–120 chars). Same actor + key + target replays the existing record; reuse by a different actor or for another target returns `409 IDEMPOTENCY_KEY_CONFLICT`.
- Public/purchasable resumes must be published, approved, and not `INACTIVE`.

## Locking rules

- Employer bookmark (`POST /resumes/:id/bookmark`), ATS add/move, resume file downloads, and chat thread creation require an active `PAID` or `FREE` unlock for that resume. Missing lock returns `403 RESUME_LOCKED`.
- `DELETE /resumes/:id/bookmark` remains idempotent without a lock check.
- Admins bypass employer unlock checks where documented.

## Resumes and jobs lifecycle

- Resume completeness is computed over 22 checks; submission requires `RESUME_MIN_COMPLETE` (30%).
- Seeker submits resume for review (`approval = PENDING`); admin approves/rejects. Approved resumes can be published immediately or scheduled (`scheduledAt`), with the maintenance job publishing due ones.
- Jobs are live for `JOB_LIFE_DAYS` (30 days); `publish`, `unpublish`, `renew` (+30 days), and `close` manage lifecycle. Public listing shows published non-expired jobs; expired published jobs render as `EXPIRED` and are marked expired by the job.
- Public job detail cache key `api:jobs:job:<id>` has a 60s TTL; owner/admin mutations invalidate it.
- Bookmarking a job is idempotent.

## Applications and ATS pipeline

- Seeker applies to a published job with one of their resumes; duplicate application is a conflict. Submission auto-creates/links an ATS candidate by scope key and stores a deterministic `matchScore` (sector + location + skill overlap + experience, clamped `35–99`).
- ATS candidate uniqueness: `scopeKey = ${employerId}:${resumeId}:${jobId ?? 'none'}`. Creating or updating onto an occupied scope returns `409 CANDIDATE_EXISTS`.
- Employer must hold an active unlock for the resume to add a candidate (admins bypass).
- Moving to `HIRED` marks the resume hired and blocks employer deletion (admins may still delete). `HIRED` candidates/owners are protected accordingly.
- ATS stage updates sync the linked application in the same transaction via `ApplicationsService.syncStageFromAts(applicationId, stage, tx?)`. Employer application stage moves also sync back to ATS.
- Seeker can withdraw an application. Chat thread between employer and seeker is created after purchase/selection under the lock rules.

## Payouts and earnings

- Available earnings = `publishedResumes * RESUME_REWARD_CENTS` (default `$0.10` per published resume) + owner share of paid sales − committed non-rejected payouts.
- Minimum payout `PAYOUT_MIN_CENTS` (default `$25`); amount cannot exceed available balance; bank or KHQR method required.
- One active payout per user: `findPendingForUser` checks `PENDING`/`APPROVED`, enforced by `activeKey = pending:${userId}`.
- Saving bank details and creating the payout happen in the same transaction.
- Admin can approve, mark paid, or reject (reason required) and attach a receipt upload; finalized payouts cannot change. Seeker can cancel a pending payout.

## Admin rules

- Suspending a user runs one transaction spanning `users.adminUpdate`, `auth.revokeAllSessions`, `jobs.unpublishAllByEmployer`, and `resumes.unpublishAllByOwner`.
- Admins cannot suspend themselves, cannot change role of an account that owns jobs/resumes/applications, and admins bypass unlock checks.
- Suspended/deleted users fail auth loading with `401`; login returns `403 ACCOUNT_SUSPENDED`.

## Uploads

- Local disk by default (`LOCAL_UPLOAD_DIR` under `apps/api/storage/uploads`); optional S3 via `STORAGE_DRIVER=s3`.
- Allowed types: PDF, Word (`.doc`/`.docx`), text, PNG, JPEG. Default max 30 MB.
- Per-resume attachment limits: 10 files total, 5 CV files. Generated files (e.g. PDF export) are tracked.
- `GET /files/:id` enforces visibility; deleting an upload clears storage.

## API conventions that carry domain meaning

- Validation failures: HTTP `400`, code `VALIDATION_ERROR`, `details.issues`.
- Error envelope: `{ error: { code, message, details?, requestId } }`.
- Idempotency conflict: `409 IDEMPOTENCY_KEY_CONFLICT`; duplicate ATS scope: `409 CANDIDATE_EXISTS`; duplicate application: `409 ALREADY_APPLIED`; below-minimum payout: `400 PAYOUT_BELOW_MINIMUM` (see `docs/API.md` for exact codes).
- Maintenance worker queue `maintenance` runs `expire-jobs`, `publish-resumes`, `cleanup-tokens`; payloads are Zod-validated, invalid payloads fail permanently with `UnrecoverableError`.
