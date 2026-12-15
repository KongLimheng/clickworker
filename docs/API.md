# Clickworker ATS API Reference

Version `0.1.0`. The REST API is served by `apps/api` (Fastify 5) and all feature
endpoints live under `/v1`. Request and response bodies are validated and serialized
with the Zod schemas in `packages/contracts`; those schemas are the source of truth.
OpenAPI is generated from the same route schemas and served as Swagger UI at `/docs`.

- Base URL (local): `http://localhost:4000`
- REST base: `http://localhost:4000/v1`
- Swagger UI: `http://localhost:4000/docs`
- Liveness: `GET /healthz`
- Readiness (Postgres + Redis): `GET /readyz`
- Service info: `GET /`

## Conventions

### Authentication

- Access tokens are short-lived JWTs (HS256, TTL `ACCESS_TOKEN_TTL_SECONDS`, default
  900 s) sent as `Authorization: Bearer <token>`.
- Refresh tokens are delivered in an `HttpOnly` cookie named by `COOKIE_NAME`
  (default `cw_refresh`, path `/v1/auth`). They are stored hashed in the database and
  rotated on every `POST /v1/auth/refresh`.
- Access tokens are re-checked against the user record on each request; suspended or
  deleted users receive `401 UNAUTHORIZED` immediately.
- Protected routes list required roles. `EMPLOYER` and `ADMIN`, or owner checks in the
  service layer, enforce resource ownership. Admins bypass employer unlock checks where
  documented.

### Pagination

List endpoints accept `?page=1&limit=20` (`limit` 1–100) plus feature filters, and return:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 1 }
}
```

### Errors

All errors use one envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": { "issues": [{ "path": "email", "message": "...", "code": "..." }] },
    "requestId": "req-1"
  }
}
```

- `requestId` comes from `X-Request-Id` when supplied or Fastify's generated ID. The
  same value is returned in the `X-Request-Id` response header.
- Validation failures (body, query, params, headers) return `400 VALIDATION_ERROR`
  with `details.issues`.
- Unknown routes return `404 ROUTE_NOT_FOUND`; unhandled failures return
  `500 INTERNAL_ERROR` without leaking internals.
- External request bodies are strict objects: unknown keys are rejected with `400`.
  Responses are serialized through their schema, so internal fields never leak.

Common domain codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`,
`ACCOUNT_EXISTS`, `EMAIL_TAKEN`, `PHONE_TAKEN`, `INVALID_CREDENTIALS`,
`ACCOUNT_SUSPENDED`, `ACCOUNT_INACTIVE`, `INVALID_REFRESH_TOKEN`, `RESUME_LOCKED`,
`RESUME_LOCKED_BY_EMPLOYER`, `FILE_LOCKED`, `ALREADY_UNLOCKED`, `NO_FREE_UNLOCKS`, `PURCHASE_NOT_PENDING`,
`IDEMPOTENCY_KEY_CONFLICT`, `CANDIDATE_EXISTS`, `CANDIDATE_HIRED`, `ALREADY_APPLIED`,
`JOB_NOT_OPEN`, `PAYOUT_BELOW_MINIMUM`, `PAYOUT_PENDING`, `PAYOUT_EXCEEDS_AVAILABLE`,
`PAYOUT_METHOD_REQUIRED`, `PAYOUT_NOT_PENDING`, `PAYOUT_FINALIZED`, `FILE_REQUIRED`,
`UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `TOO_MANY_CV_FILES`.

### Idempotency

`POST /v1/purchases/free`, `POST /v1/purchases/khqr`, and `POST /v1/payouts` accept an
optional `Idempotency-Key` request header (1–120 characters). The key is stored on the
created record and scoped to the actor and target:

- Same actor + same key + same resume/amount → replays the existing result (no new
  purchase/payout, no double accounting).
- Same key reused by a different actor or for a different target →
  `409 IDEMPOTENCY_KEY_CONFLICT`.
- Concurrent requests are serialized by the unique key constraint.

### Pagination, dates and numbers

- Dates are ISO-8601 UTC strings.
- Monetary values in API responses are US dollars as numbers (e.g. `1.5`, `180`).
  Revenue splits are rounded to cents internally.
- IDs are UUID strings.

## Authentication and account — `/v1/auth`, `/v1/users`

| Method  | Path                    | Auth                     | Description                                                                                                                                                                                                                       |
| ------- | ----------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`  | `/auth/register`        | public                   | Register `SEEKER` or `EMPLOYER`. Body: `role`, `password`, and `email` or `phone`; seekers need `name`, employers need `companyName` + `contactName`. Returns `201 { user, accessToken, expiresIn }` and sets the refresh cookie. |
| `POST`  | `/auth/login`           | public                   | Body `{ identifier, password }`; `identifier` is email or phone. Returns `200` auth payload + refresh cookie. Wrong credentials → `401 INVALID_CREDENTIALS`; suspended → `403 ACCOUNT_SUSPENDED`.                                 |
| `POST`  | `/auth/refresh`         | refresh cookie           | Rotates the refresh token; returns `200` auth payload and a new cookie. Missing/invalid → `401 INVALID_REFRESH_TOKEN`.                                                                                                            |
| `POST`  | `/auth/logout`          | optional bearer / cookie | Revokes the refresh session and clears the cookie. `204`.                                                                                                                                                                         |
| `GET`   | `/auth/me`              | authenticated            | Returns `{ user }` for the current user, including private profile fields for the owner.                                                                                                                                          |
| `POST`  | `/auth/change-password` | authenticated            | Body `{ currentPassword, newPassword }`. Revokes all refresh sessions and clears the cookie. `204`.                                                                                                                               |
| `GET`   | `/users/me`             | authenticated            | Current user profile (`{ user }`).                                                                                                                                                                                                |
| `PATCH` | `/users/me`             | authenticated            | Role-specific profile update: seeker profile fields / payout bank details, employer company/contact fields, or admin name/email/phone. `200 { user }`.                                                                            |
| `GET`   | `/users/:id/public`     | public                   | Minimal public profile `{ user: { id, role, companyName, companySlug } }`.                                                                                                                                                        |

Rate limits: auth routes default to `AUTH_RATE_LIMIT_MAX` (10/min), refresh 60/min;
global default is `RATE_LIMIT_MAX` (300/min). Exceeding a limit returns
`429 RATE_LIMITED`.

## Meta and companies

| Method | Path               | Auth   | Description                                                                                              |
| ------ | ------------------ | ------ | -------------------------------------------------------------------------------------------------------- |
| `GET`  | `/meta`            | public | UI constants: sectors, cities, benefits, job/work types, application stages and banks.                   |
| `GET`  | `/companies`       | public | Paginated company directory. Query: `q`, `sector`, `page`, `limit`. Returns `{ data: Company[], meta }`. |
| `GET`  | `/companies/:slug` | public | Company profile by slug, including its published jobs. `{ company }`.                                    |

## Jobs — `/v1/jobs`

| Method   | Path                  | Auth                        | Description                                                                                                                                                                                                                                                             |
| -------- | --------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/jobs`               | public                      | Paginated published, non-expired jobs. Query: `q`, `category`, `type`, `location`, `employerId`, `minSalary`, `maxSalary`, `sort` (`newest`, `salary`, `popular`), `page`, `limit`. With a bearer token, `savedByMe`/`appliedByMe` are filled.                          |
| `GET`    | `/jobs/saved`         | authenticated               | Paginated jobs saved by the current user.                                                                                                                                                                                                                               |
| `GET`    | `/jobs/mine`          | `EMPLOYER`                  | Employer's jobs. Query: `status`, `q`, pagination.                                                                                                                                                                                                                      |
| `GET`    | `/jobs/:id`           | public                      | Job detail `{ job }`. Drafts/unpublished jobs are only visible to their owner or admins. Increments views for public reads; cached under `api:jobs:job:<id>` for 60 s.                                                                                                  |
| `POST`   | `/jobs`               | `EMPLOYER`                  | Create a job. Body: `title`, `category`, `type`, `location`, `description`, optional `khmerTitle`, salary fields, `posts`, `schedule`, `requirements`, `benefits`, `status` (`DRAFT` default or `PUBLISHED`), `expiresAt` (future; defaults to 30 days). `201 { job }`. |
| `PATCH`  | `/jobs/:id`           | owner `EMPLOYER` or `ADMIN` | Update job fields/status (including `CLOSED`). Invalidates public job cache. `200 { job }`.                                                                                                                                                                             |
| `POST`   | `/jobs/:id/publish`   | owner `EMPLOYER` or `ADMIN` | Publish a draft/unpublished job; sets `publishedAt` and 30-day `expiresAt` when missing. `200 { job }`.                                                                                                                                                                 |
| `POST`   | `/jobs/:id/unpublish` | owner `EMPLOYER` or `ADMIN` | Move a published job to `UNPUBLISHED`. `200 { job }`.                                                                                                                                                                                                                   |
| `POST`   | `/jobs/:id/renew`     | owner `EMPLOYER` or `ADMIN` | Renew an expired/closed/published job for another 30 days from now. `200 { job }`.                                                                                                                                                                                      |
| `POST`   | `/jobs/:id/save`      | authenticated               | Save a job (idempotent). `204`.                                                                                                                                                                                                                                         |
| `DELETE` | `/jobs/:id/save`      | authenticated               | Remove a saved job (idempotent). `204`.                                                                                                                                                                                                                                 |

Jobs remain published for **30 days** (`JOB_LIFE_DAYS`). Expired jobs render as
`EXPIRED` in reads and are marked expired by the maintenance worker.

## Resumes, pricing and publishing — `/v1/resumes`

| Method   | Path                  | Auth                      | Description                                                                                                                                                                                                                                                                                             |
| -------- | --------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/resumes`            | public                    | Paginated published, approved, non-inactive resumes. Query: `q`, `category`, `workType`, `location`, `minSalary`, `maxSalary`, `minExperience`, `sort` (`newest`, `salary`, `experience`), pagination.                                                                                                  |
| `GET`    | `/resumes/mine`       | `SEEKER` or `ADMIN`       | Own resumes (seekers) or all resumes (admins). Query: `status`, `approval`, pagination.                                                                                                                                                                                                                 |
| `GET`    | `/resumes/:id`        | public / owner / admin    | Resume detail `{ resume }`. Unpublished resumes require owner or admin; other seekers receive `403 EMPLOYER_ONLY` and employers without an unlock receive a locked view.                                                                                                                                |
| `GET`    | `/resumes/:id/quote`  | `EMPLOYER` or `ADMIN`     | Unlock quote `{ quote: { total, parts, ... } }` computed from the resume profile.                                                                                                                                                                                                                       |
| `POST`   | `/resumes`            | `SEEKER` or `ADMIN`       | Create a resume. Body includes applicant name, headline, category, work type, location, experience, skills, languages, summary, contact fields, experience/education/certification arrays, optional `photoUrl`, salary fields, and `submit` (default `false`). `201 { resume }` with completeness info. |
| `PATCH`  | `/resumes/:id`        | owner `SEEKER` or `ADMIN` | Update resume fields; `submit: true` submits for review when complete enough. `200 { resume }`.                                                                                                                                                                                                         |
| `DELETE` | `/resumes/:id`        | owner `SEEKER` or `ADMIN` | Delete resume. `204`.                                                                                                                                                                                                                                                                                   |
| `POST`   | `/resumes/:id/submit` | owner `SEEKER`            | Submit a draft resume for admin review. Requires at least `RESUME_MIN_COMPLETE` (30%) completeness; sets `approval=PENDING`. `200 { resume }`.                                                                                                                                                          |

Pricing (USD): `$1` base + role weight (entry 0 / specialist 3 / manager 5 /
executive 8) + sector weight + experience + skills + languages, rounded to the nearest
`$0.50` and clamped to **$1–$25**. Completeness is computed from 22 checks.

Publishing flow: seeker creates/updates and submits (`approval=PENDING`) → admin
approves or rejects → approved resume can be published immediately or scheduled
(`scheduledAt`, published by the maintenance job). Only published + approved +
non-inactive resumes appear publicly and can be unlocked. Admin endpoints below handle
approval, rejection and unpublishing.

## Uploads and files — `/v1/uploads`, `/v1/files`, `/v1/resumes/:id/files`

| Method   | Path                         | Auth                      | Description                                                                                                                                                                                                                                                                                                     |
| -------- | ---------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/uploads`                   | authenticated             | `multipart/form-data` with one file field. Query: `kind` (`CV`, `CERTIFICATE`, `PORTFOLIO`, `IMAGE`, `OTHER`), `visibility` (`PRIVATE` default, `PUBLIC`), `resumeId`, `generated`. `201 { file }`. Allowed MIME types: PDF, Word (`.doc`/`.docx`), plain text, PNG, JPEG; max `MAX_UPLOAD_MB` (default 30 MB). |
| `GET`    | `/uploads/mine`              | authenticated             | Paginated uploads owned by the actor. Query: `kind`, pagination. `{ data: Upload[], meta }`.                                                                                                                                                                                                                    |
| `GET`    | `/files/:id`                 | optional                  | Streams the file inline (`Content-Disposition`), or `302` redirects to a signed S3 URL when `STORAGE_DRIVER=s3`. Public files are open; private files require owner, admin, or an allowed viewer (an employer viewing resume attachments must hold an active unlock, otherwise `403 FILE_LOCKED`).              |
| `POST`   | `/resumes/:id/files`         | owner `SEEKER` or `ADMIN` | Link an uploaded file to a resume. Body `{ fileId, kind (CV default), sortOrder }`. `201 { file }` when newly linked, `200` when relinking. Limited to 10 resume attachments and 5 CV files.                                                                                                                    |
| `DELETE` | `/resumes/:id/files/:fileId` | owner `SEEKER` or `ADMIN` | Unlink a file from the resume. `204`.                                                                                                                                                                                                                                                                           |
| `DELETE` | `/uploads/:id`               | owner or `ADMIN`          | Delete an upload record and its stored bytes. `204`.                                                                                                                                                                                                                                                            |

Storage driver is selected by `STORAGE_DRIVER`: `local` writes under `LOCAL_UPLOAD_DIR`
(default `apps/api/storage/uploads`); `s3` uses `S3_REGION`, `S3_BUCKET`, optional
credentials, and optional `S3_ENDPOINT`/`S3_FORCE_PATH_STYLE` for S3-compatible stores.

## Applications — `/v1/applications`, `/v1/jobs/:id/apply`

| Method  | Path                         | Auth                                    | Description                                                                                                                                                                                                                                                  |
| ------- | ---------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST`  | `/jobs/:id/apply`            | `SEEKER`                                | Apply to a published, open job. Body `{ resumeId?, coverLetter?, expectedSalary? }`. One application per job per seeker (`409 ALREADY_APPLIED`). `201 { application }`. Auto-creates/links an ATS candidate and stores a deterministic `matchScore` (35–99). |
| `GET`   | `/applications/mine`         | `SEEKER`                                | Seeker's applications. Query: `stage`, pagination.                                                                                                                                                                                                           |
| `GET`   | `/applications/:id`          | owner seeker, owning employer, or admin | Application detail `{ application }`.                                                                                                                                                                                                                        |
| `GET`   | `/jobs/:id/applications`     | owner `EMPLOYER` or `ADMIN`             | Applications for a job. Query: `stage`, `q`, pagination. Response includes `{ data, meta, job: { id, title, companyName } }`.                                                                                                                                |
| `PATCH` | `/applications/:id/stage`    | owner `EMPLOYER` or `ADMIN`             | Body `{ stage, employerNote?, rejectionReason? }`. Moving to `HIRED` marks the resume hired; the change is mirrored to the linked ATS candidate. `200 { application }`.                                                                                      |
| `POST`  | `/applications/:id/withdraw` | owner `SEEKER`                          | Withdraw a non-final application (`stage=WITHDRAWN`, ATS synced). `200 { application }`.                                                                                                                                                                     |

Stages: `APPLIED`, `SKILL_SCREENED`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`,
`WITHDRAWN`.

## ATS pipeline — `/v1/ats/candidates`

A candidate is uniquely identified by
`scopeKey = ${employerId}:${resumeId}:${jobId ?? 'none'}`.

| Method   | Path                  | Auth                              | Description                                                                                                                                                                                                                                                      |
| -------- | --------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/ats/candidates`     | authenticated (scoped in service) | Paginated candidates. Query: `stage`, `jobId`, `resumeId`, `employerId`, `q`, pagination. `meta` also includes `stageCounts` and `pipeline`.                                                                                                                     |
| `POST`   | `/ats/candidates`     | `EMPLOYER` or `ADMIN`             | Add a resume to the pipeline. Body `{ resumeId, jobId?, stage=APPLIED, score?, tag?, note? }`. Employer must hold an active unlock for the resume (`403 RESUME_LOCKED`; admins bypass). Target scope must be free (`409 CANDIDATE_EXISTS`). `201 { candidate }`. |
| `PATCH`  | `/ats/candidates/:id` | owner employer or `ADMIN`         | Update `stage`, `score`, `tag`, `note`, `jobId`. Moving onto an occupied scope returns `409 CANDIDATE_EXISTS`. Stage changes sync the linked application in the same transaction; `HIRED` marks the resume hired. `200 { candidate }`.                           |
| `DELETE` | `/ats/candidates/:id` | owner employer or `ADMIN`         | Remove a candidate. Employers cannot delete a `HIRED` candidate (`409 CANDIDATE_HIRED`); admins can. `204`.                                                                                                                                                      |

The response serializer never exposes `scopeKey` or internal employer ids beyond the
candidate's own `employerId` field.

## Bookmarks — `/v1/bookmarks`, `/v1/resumes/:id/bookmark`

| Method   | Path                    | Auth       | Description                                                                                                                                                      |
| -------- | ----------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/bookmarks`            | `EMPLOYER` | Paginated bookmarked resumes with unlock state. Query: `q`, pagination.                                                                                          |
| `POST`   | `/resumes/:id/bookmark` | `EMPLOYER` | Bookmark a published resume. Requires an active `PAID` or `FREE` unlock by the same employer (`403 RESUME_LOCKED` otherwise); unpublished resume → `404`. `204`. |
| `DELETE` | `/resumes/:id/bookmark` | `EMPLOYER` | Idempotent unbookmark; does not require an unlock. `204`.                                                                                                        |
| `GET`    | `/resumes/:id/bookmark` | `EMPLOYER` | Status `{ bookmarked, unlocked, quote }`.                                                                                                                        |

## Chat — `/v1/chat`

| Method | Path                         | Auth                      | Description                                                                                                                                                                                                                                         |
| ------ | ---------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/chat/threads`              | authenticated participant | Paginated threads for the actor (admins see all). Query: `q`, `unreadOnly`, pagination.                                                                                                                                                             |
| `GET`  | `/chat/unread-count`         | authenticated             | `{ unread, threads }`.                                                                                                                                                                                                                              |
| `POST` | `/chat/threads`              | `SEEKER` or `EMPLOYER`    | Get or create a thread. Body `{ resumeId, employerId?, jobId?, message? }`. Returns `201` when created, `200` when an existing thread is returned. Employer access to a resume requires an active unlock; seeker must own the resume. `{ thread }`. |
| `GET`  | `/chat/threads/:id`          | participant               | Thread detail `{ thread }`.                                                                                                                                                                                                                         |
| `GET`  | `/chat/threads/:id/messages` | participant               | Paginated messages plus `thread` summary. Query: pagination. `{ data, meta, thread }`.                                                                                                                                                              |
| `POST` | `/chat/threads/:id/messages` | participant               | Send message `{ text }` (1–4000 chars). `201 { message }`.                                                                                                                                                                                          |
| `POST` | `/chat/threads/:id/read`     | participant               | Mark thread read for the actor. `200 { thread }`.                                                                                                                                                                                                   |

## Purchases and resume unlocks — `/v1/purchases`

| Method   | Path                     | Auth                                      | Description                                                                                                                                                                                                                                                                                                                                                   |
| -------- | ------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/purchases`             | authenticated                             | Paginated purchases visible to the actor (employers see theirs, seekers see sales of their resumes, admins see all). Query: `status`, `employerId`, `ownerId`, pagination.                                                                                                                                                                                    |
| `GET`    | `/purchases/:id`         | purchase employer, resume owner, or admin | Purchase detail `{ purchase }`.                                                                                                                                                                                                                                                                                                                               |
| `POST`   | `/purchases/free`        | `EMPLOYER`                                | Unlock using one of `FREE_EMPLOYER_RESUMES` (default 5). Body `{ resumeId }`. Supports `Idempotency-Key`. `201 { purchase, freeUnlocksLeft }`. Errors: `409 ALREADY_UNLOCKED`, `409 NO_FREE_UNLOCKS`, `404` for unavailable resume.                                                                                                                           |
| `POST`   | `/purchases/khqr`        | `EMPLOYER`                                | Create a paid KHQR unlock. Body `{ resumeId }`, supports `Idempotency-Key`. `201 { purchase, payment: { reference, amount, currency, checkoutUrl, khqrImageUrl, instructions }, message? }`. Purchase starts `PENDING`; when `PAYMENTS_AUTO_VERIFY=true` it is immediately activated (`PAID`). Otherwise confirm with a transaction ID or admin verification. |
| `POST`   | `/purchases/:id/confirm` | owning `EMPLOYER`                         | Confirm a pending KHQR purchase. Body `{ txnId }` (4–120 chars). `200 { purchase }` (`PAID`). Non-pending → `409 PURCHASE_NOT_PENDING`.                                                                                                                                                                                                                       |
| `DELETE` | `/purchases/:id`         | owning `EMPLOYER`                         | Cancel a pending purchase (`204`).                                                                                                                                                                                                                                                                                                                            |

Revenue split for paid unlocks: resume owner receives `OWNER_SHARE_PERCENT` (default
70%), platform keeps the remainder. An unlock grants access to resume details and is
required for bookmarking, ATS selection, and chat (admins bypass where noted). A
pending KHQR purchase has `status=PENDING`; only one pending purchase per
employer+resume is allowed.

## Payouts and earnings — `/v1/payouts`, `/v1/admin/payouts`

| Method   | Path                 | Auth           | Description                                                                                                                                                                                                                                                                                                                                               |
| -------- | -------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/payouts/earnings`  | authenticated  | `{ earnings: EarningsSummary, payoutProfile }`. Earnings include published-resume reward (`publishedResumes × RESUME_REWARD_CENTS`, default $0.10) + owner share of paid sales, minus committed non-rejected payouts.                                                                                                                                     |
| `GET`    | `/payouts/mine`      | authenticated  | Own payout requests. Query: `status`, pagination.                                                                                                                                                                                                                                                                                                         |
| `POST`   | `/payouts`           | `SEEKER`       | Request a payout. Body `{ amount, bankName?, accountName?, accountNumber?, khqrUrl? }`. Supports `Idempotency-Key`. Must have a bank account or KHQR method, meet `PAYOUT_MIN_CENTS` ($25 default), not exceed available balance, and have no other in-progress payout. `201 { payout, earnings }`. Saves payment profile fields in the same transaction. |
| `GET`    | `/payouts/:id`       | owner or admin | Payout detail `{ payout }`.                                                                                                                                                                                                                                                                                                                               |
| `DELETE` | `/payouts/:id`       | owner `SEEKER` | Cancel a pending payout request. `204`.                                                                                                                                                                                                                                                                                                                   |
| `GET`    | `/admin/payouts`     | `ADMIN`        | All payouts with processedBy/receipt info. Query: `status`, `userId`, pagination.                                                                                                                                                                                                                                                                         |
| `PATCH`  | `/admin/payouts/:id` | `ADMIN`        | Update payout status/receipt. Body `{ status?: APPROVED\|PAID\|REJECTED, rejectionReason?, receiptFileId? }`. Rejection requires a reason; rejected/paid payouts are finalized. `200 { payout }`.                                                                                                                                                         |

## Admin — `/v1/admin`

All routes require `ADMIN`.

| Method  | Path                          | Description                                                                                                                                                                                                                                                                      |
| ------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`   | `/admin/stats`                | Dashboard aggregates: users, jobs, resumes, applications, revenue, payouts, pending purchases, stages.                                                                                                                                                                           |
| `GET`   | `/admin/users`                | Paginated users with counts. Query: `role`, `status`, `q`, pagination.                                                                                                                                                                                                           |
| `PATCH` | `/admin/users/:id`            | Body `{ status?, role? }`. Suspending revokes all sessions and unpublishes the user's jobs/resumes in one transaction. Cannot suspend self (`409 CANNOT_SUSPEND_SELF`) or change role of users owning jobs/resumes/applications (`409 ROLE_CHANGE_BLOCKED`). Returns `{ user }`. |
| `GET`   | `/admin/jobs`                 | Paginated jobs with employer and application counts. Query: `status`, `q`, `employerId`, pagination.                                                                                                                                                                             |
| `PATCH` | `/admin/jobs/:id`             | Body `{ status?, expiresAt? }`. `{ job }`.                                                                                                                                                                                                                                       |
| `GET`   | `/admin/resumes`              | Paginated resumes. Query: `approval`, `published` (`true`/`false`), `q`, pagination.                                                                                                                                                                                             |
| `POST`  | `/admin/resumes/:id/approve`  | Body `{ note? }`. Approve a pending resume. `{ resume }`.                                                                                                                                                                                                                        |
| `POST`  | `/admin/resumes/:id/reject`   | Body `{ note }` (required, min 3 chars). `{ resume }`.                                                                                                                                                                                                                           |
| `GET`   | `/admin/purchases`            | Paginated purchases. Query: `status`, `employerId`, pagination.                                                                                                                                                                                                                  |
| `POST`  | `/admin/purchases/:id/verify` | Body `{ txnId? }`. Verify/activate a pending KHQR purchase. `{ purchase }`.                                                                                                                                                                                                      |
| `POST`  | `/admin/purchases/:id/refund` | Body `{ reason }`. Refund a paid purchase (`409 ALREADY_REFUNDED` on repeat). `{ purchase }`.                                                                                                                                                                                    |
| `GET`   | `/admin/audit-logs`           | Paginated audit log. Query: `action`, `actorId`, `entityType`, `entityId`, `from`, `to`, pagination.                                                                                                                                                                             |

Audit events are recorded for sensitive actions such as `AUTH_REGISTER`, `AUTH_LOGIN`,
`AUTH_LOGOUT`, `JOB_CREATED`, `JOB_UPDATED`, `RESUME_UNLOCKED_FREE`,
`RESUME_UNLOCKED_PAID`, `PURCHASE_REFUNDED`, `PAYOUT_REQUESTED`, `ADMIN_USER_SUSPENDED`,
`ADMIN_USER_UPDATED`, `ADMIN_JOB_UPDATED` and file cleanup actions.

## Maintenance worker and queues

The BullMQ worker (`apps/api/src/worker.ts`, run separately via `npm run dev:worker` or
`npm run start:worker -w @repo/api`) consumes the `maintenance` queue registered for
repeatable scheduling every `MAINTENANCE_INTERVAL_MINUTES` (default 15):

- `expire-jobs` — marks published jobs past `expiresAt` as `EXPIRED`.
- `publish-resumes` — publishes approved resumes whose `scheduledAt` has passed.
- `cleanup-tokens` — deletes expired/revoked refresh tokens.

Payloads are validated with Zod; invalid payloads fail permanently with
`UnrecoverableError` (no retries). Jobs are configured with retries and exponential
backoff. The `email` queue name is reserved in `@repo/redis` but no email job handler
ships yet.

## Business rules quick reference

| Rule                           | Default / behavior                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| Resume unlock price            | `$1` base, weighted additions, rounded to `$0.50`, clamped `$1–$25`                                 |
| Owner revenue share            | 70% of paid unlocks (`OWNER_SHARE_PERCENT`)                                                         |
| Resume publishing reward       | `$0.10` per published resume (`RESUME_REWARD_CENTS`)                                                |
| Minimum payout                 | `$25` (`PAYOUT_MIN_CENTS`)                                                                          |
| Free employer unlocks          | 5 (`FREE_EMPLOYER_RESUMES`)                                                                         |
| Job lifetime                   | 30 days (`JOB_LIFE_DAYS`)                                                                           |
| Resume submission completeness | 30% (`RESUME_MIN_COMPLETE`)                                                                         |
| ATS scope key                  | `${employerId}:${resumeId}:${jobId ?? 'none'}` (unique)                                             |
| Match score                    | deterministic sector/location/skills/experience score clamped 35–99                                 |
| Chat/ATS/bookmark lock         | Active `PAID`/`FREE` unlock required for employers (except DELETE bookmark and admin bypass on ATS) |
| Purchase auto-verify           | `PAYMENTS_AUTO_VERIFY=true` activates KHQR purchases immediately; default false                     |

For exact field-level definitions, see the Zod schemas in `packages/contracts/src` or
the generated Swagger UI at `/docs`.
