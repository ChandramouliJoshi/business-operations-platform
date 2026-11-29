# Nexora Business OS — Final Pre-Deployment Audit

Audit date: 2026-11-30  
Scope: read-only repository, configuration and test review for a proposed Vercel Hobby / Render Free / Neon Free / Resend deployment.

## Overall assessment

**Not deployment-ready yet.** The application source and current non-database verification are in good shape, but deployment must be blocked until the Neon schema and Prisma migration baseline are verified and reconciled. The reported `users.password_changed_at` error is direct evidence that at least one runtime database is behind the application schema.

The audit did not run migrations, `db push`, E2E tests, or any database command. No deployment or source-code change was performed.

## Current verification evidence

Fresh checks run during this audit:

| Check | Result |
|---|---|
| Backend unit tests | **47/47 passed**, 34 test files |
| Frontend component/password-policy tests | **10/10 Vitest tests passed**; password-policy Node tests **3/3 passed** |
| Backend production build | **Passed** |
| Frontend production build | **Passed**; initial JS 468.23 kB minified, largest deferred chart chunk 403.42 kB |
| `git diff --check` | **Passed**; Git emitted existing LF/CRLF warnings only |
| Prisma schema validation | Not rerun during this read-only audit; previously documented as passed |
| Backend E2E tests | Not run; database commands and database-dependent execution were intentionally excluded |
| Browser QA against a deployed or live authenticated backend | Not verified |

Historical documentation records 42/42 E2E tests and earlier 28/28 and 43/43 milestones. Those results are not treated as current deployment evidence; the current E2E result remains unverified in this audit.

## Findings by severity

### BLOCKER — Database schema and migration baseline are unverified

The Prisma schema and generated runtime select `users.password_changed_at`. Migration `20261129120000_add_password_reset_tokens` adds that nullable column and the `password_reset_tokens` table. Migration `20261129123000_add_user_token_version` adds `users.token_version`. The workflow migration is earlier in the repository history.

The error `column users.password_changed_at does not exist` means the connected database schema does not contain the first password-recovery migration's column. This is schema drift, not an authentication-code defect. The repository contains additive migrations but no initial historical baseline that proves an existing Neon/Supabase database's `_prisma_migrations` table matches the actual schema. Migration history and physical schema therefore cannot be assumed to be synchronized.

Do not deploy the current backend against that database until the target is identified, backed up/branched, and reconciled through a reviewed staging procedure. Do not use `prisma db push` against Neon or any shared environment.

### BLOCKER — Production migration release procedure is not automated

`backend/package.json` has build and start scripts but no production migration-deploy script. Nest startup does not apply Prisma migrations. A release therefore needs an explicit, approved migration step before the new backend starts. Applying migrations without first establishing the baseline could fail or incorrectly represent the existing schema.

### HIGH — Live deployment and authenticated browser verification are outstanding

The repository has component tests and a mocked screenshot workflow, but authenticated browser QA against the actual deployment, Neon, and Resend has not been verified. The following remain untested: live login/registration, organization switching, CRUD journeys, role restrictions, password-recovery delivery, protected-route behavior after reset, mobile layouts, deployed CORS, and the deployed `/health` response.

### HIGH — CORS and runtime configuration must fail safely by deployment policy

The backend uses the exact `FRONTEND_URL` value for CORS and falls back to `http://localhost:5173` if it is absent. Render must always receive the exact HTTPS Vercel origin; the fallback must never be relied upon in production. The frontend embeds `VITE_API_URL` at build time, so changing it requires a new Vercel build.

### HIGH — Password-reset throttling is process-local

Forgot-password requests use independent IP and normalized-email buckets and preserve generic responses. The implementation is appropriate for a single process, but the buckets are in memory. A Render restart clears them, and multiple instances would not share them. This is a public-demo operational risk; use an external rate-limit store or a platform edge control before scaling or exposing the endpoint broadly.

### HIGH — Browser token storage remains an XSS-sensitive design choice

The frontend stores the JWT in `sessionStorage`. The backend validates the JWT and compares its `token_version` with the current user record; a successful password reset atomically increments the version, so existing tokens are rejected. This is functionally sound, but a future hardening increment should evaluate secure HttpOnly cookies with CSRF protection and a strict Content Security Policy.

### MEDIUM — Email-provider failure handling needs operational monitoring

Resend delivery is optional in the code path and failures return a generic forgot-password response without exposing account existence or a raw token. A token can still exist after delivery fails, so production should monitor provider failures and provide a support/retry path without logging tokens.

### MEDIUM — Free-tier operational constraints are unverified

Neon Free, Render Free and Resend Free may impose cold starts, connection limits, email quotas, domain-verification requirements and sleep behavior. These limits were not tested against a deployed environment and should be documented for the demo.

### MEDIUM — Browser and visual QA coverage is incomplete

The browser smoke documentation records public/mock coverage and blocked authenticated/responsive coverage. The screenshot script is deterministic and mocks API responses; its images must not be presented as evidence of live backend integration.

### LOW — Portfolio polish

The repository includes architecture and ER documentation, a screenshot-generation script and README references. Keep screenshots clearly labeled as deterministic demo captures and refresh historical test-count wording when milestones change.

## Database integrity review

### Implemented schema relevant to the incident

- `users.password_changed_at TIMESTAMP(6) NULL`: added by `20261129120000_add_password_reset_tokens`.
- `users.token_version INTEGER NOT NULL DEFAULT 0`: added by `20261129123000_add_user_token_version`.
- `password_reset_tokens.token_hash VARCHAR(64) UNIQUE`: stores the SHA-256 hash only; the raw token is not persisted.
- Reset-token expiry and single-use fields are indexed and linked to users with a cascading foreign key.
- Password reset claims a token atomically, updates the password and increments the token version in one transaction.

### Safe remediation sequence

This is an instruction for an authorized operator; it was not executed during this audit.

1. Confirm the exact Neon connection target without printing credentials. Read-only inspect `information_schema.columns`, constraints, indexes, and `_prisma_migrations` for the target database.
2. Compare the physical schema with all repository migrations. Confirm whether workflow-control, password-reset, and token-version migrations are absent, partially applied, or merely missing migration-history rows.
3. Create a Neon branch/backup or equivalent recovery point and test against a staging branch first.
4. Establish a reviewed Prisma baseline for any pre-existing schema. Do not mark a migration applied unless the corresponding schema is already present and reviewed.
5. In staging, run the reviewed `npx prisma migrate deploy` procedure from `backend` using only the staging/Neon branch URL. Verify the three new fields/tables, constraints, indexes, application startup and `/health`.
6. Apply the same reviewed migration procedure to the intended production Neon database during an approved release window, then start the backend and run smoke tests.
7. If the target is not the intended Neon database, stop. Never use Supabase, `aivoa_rca`, development, or production as an E2E substitute.

## Security review

Verified in source:

- Registration and reset passwords use bcrypt cost 12 and centralized strength validation.
- JWTs include `token_version`; the strategy loads the current user version and rejects mismatches.
- Reset tokens use cryptographically secure random bytes, are stored only as SHA-256 hashes, expire after 20 minutes, and are atomically claimed once.
- Forgot-password responses are generic for both known and unknown email addresses.
- IP and email rate limits are independent; changing the email cannot bypass the IP bucket.
- Organization-scoped controllers use `JwtAuthGuard` and `PermissionsGuard` with explicit permission decorators. Owner bypass is implemented in the guard; service-level organization predicates are also present in the reviewed modules.
- Project, task, member, department, workflow, request, approval, notification, audit-log and analytics routes are protected according to their controller design. The health endpoint and public authentication endpoints are intentionally unauthenticated.
- Global validation uses whitelist and forbidden-property handling.
- CORS is configured from `FRONTEND_URL`; HTTPS and an exact production origin are deployment requirements.
- No production reset-token handoff should be enabled: the raw token is exposed only under the explicit test-only condition `NODE_ENV=test` and `PASSWORD_RESET_TEST_MODE=true`.

Deployment risks still requiring verification:

- Secrets must exist only in Vercel/Render/Neon/Resend secret configuration, never in frontend variables or committed files.
- Confirm that production logs contain no request bodies, passwords, reset tokens or JWTs.
- Use a non-privileged demo account and synthetic organization data; never publish real credentials.
- Verify the deployed Resend sender domain and reset URL before enabling recovery emails.

## Deployment configuration

### Vercel Hobby — frontend

- Root directory: `frontend`.
- Install: `npm ci`.
- Build: `npm run build`.
- Output directory: `dist` relative to the frontend root.
- Build environment: `VITE_API_URL=https://<render-service>.onrender.com`.
- Add an SPA fallback/rewrite to `index.html` for BrowserRouter deep links if Vercel does not provide it automatically.
- Do not add `DATABASE_URL`, `JWT_SECRET`, Resend credentials or any other server secret to Vercel.

### Render Free — backend

- Root directory: `backend`.
- Build: `npm ci && npx prisma generate && npm run build`.
- Start: `npm run start:prod`.
- Health check path: `/health`.
- Required runtime variables: `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`.
- Optional runtime variables: `PORT`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `PASSWORD_RESET_URL`.
- `FRONTEND_URL` must be the exact deployed Vercel origin, including scheme and without an unintended path.
- Run the approved Prisma migration deployment step before starting the release; Nest startup does not perform it.

### Neon Free — PostgreSQL

- Use the Neon-provided pooled or direct connection string appropriate for Prisma and the plan.
- Keep the connection string only in Render's secret environment configuration.
- Verify SSL/connection settings supplied by Neon and confirm the schema/migration baseline before application startup.
- Do not use `db push` or reset commands for the deployment database.

### Resend Free — password recovery

- Configure `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL` in Render only.
- Set `PASSWORD_RESET_URL` to the deployed frontend reset route.
- Verify the sender domain, quota and delivery before enabling public recovery.
- Treat provider failure as a generic user response and monitor it operationally without logging tokens.

## Exact remediation sequence before release

1. Resolve the Neon target and inspect its physical schema and `_prisma_migrations` history.
2. Establish or correct the migration baseline using a backup/branch and staging validation.
3. Apply the reviewed additive migrations with `npx prisma migrate deploy`; never use `db push` for Neon production.
4. Deploy the backend with the exact Render environment and confirm `/health` reports database availability.
5. Deploy the frontend with the Render HTTPS origin in `VITE_API_URL` and verify SPA deep links.
6. Verify CORS, login, organization isolation, project/task CRUD, roles, workflows, requests/approvals, notifications, audit logs and analytics with synthetic demo data.
7. Verify forgot-password delivery through Resend, reset-token single use, old-password rejection and JWT invalidation.
8. Run the isolated E2E suite against a dedicated test database and record the current result; run authenticated browser QA at desktop, tablet and mobile sizes.
9. Only after these checks, publish a demo account and refresh README screenshots/documentation.

## Explicitly unverified areas

- Neon physical schema and `_prisma_migrations` table; no database connection was made.
- Production/staging migration execution and rollback readiness.
- Live Render startup, Neon connectivity and `/health` response.
- Live Vercel routing, CORS and frontend-to-backend API requests.
- Real Resend delivery, sender verification, quota and failure monitoring.
- Current backend E2E execution against the target deployment database.
- Authenticated browser journeys, responsive behavior and browser console/network diagnostics against the deployed system.
- Multi-instance rate-limit behavior and free-tier capacity under load.
- Production log review and final secret-scanning review.

## Audit conclusion

Nexora has substantial implemented functionality and strong fresh unit/build evidence, including token-version JWT invalidation and tenant-aware authorization. It is suitable for continued staging work and manual Git review, but **not for public deployment until the database mismatch and migration baseline are resolved and the explicitly unverified deployment/browser checks are executed**.
