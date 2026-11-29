# Nexora Database Investigation

Investigation date: 2026-11-30  
Mode: read-only repository and configuration review. No Prisma command, SQL query, migration, `db push`, reset, or database connection was executed.

## Recommendation

**STOP — MORE INVESTIGATION REQUIRED**

The normal development backend resolves to a Supabase PostgreSQL database. Its physical schema and Prisma migration-history table were intentionally not queried because this investigation was required to avoid unnecessary access to Supabase. The missing-column incident is therefore strongly indicative of schema drift, but the exact database state and migration-history classification are not proven yet.

## 1. Identified database target

The target was identified from metadata only; credentials, query strings and complete connection strings were not printed.

| Runtime | Source | Provider | Host | Port | Database | SSL / pooling indication |
|---|---|---|---|---:|---|---|
| Normal backend development | `backend/.env` | PostgreSQL on Supabase | `aws-0-ap-northeast-2.pooler.supabase.com` | 5432 | `postgres` | SSL mode is not explicit in the URL; hostname indicates a Supabase pooler endpoint |
| E2E configuration | `backend/.env.test.local` | Local PostgreSQL | `localhost` | 5432 | `nexora_e2e_test` | SSL mode is not explicit; no pooler hostname indicated |

No `backend/.env.local` or `backend/.env.test` file was present. The E2E file is not the normal development target and is loaded only by the E2E configuration/helper.

### Environment loading and precedence

- `backend/src/app.module.ts` calls `ConfigModule.forRoot({ isGlobal: true })` with the default dotenv behavior. The normal backend therefore loads `backend/.env` when started from the backend directory, while already-present process environment variables take precedence.
- `backend/src/prisma/prisma.service.ts` passes `process.env.DATABASE_URL` directly to `PrismaPg`.
- `backend/prisma7.config.ts` imports `dotenv/config` and points Prisma at `prisma/schema.prisma` and `prisma/migrations`; its default dotenv source is `.env`, with an already-set process variable taking precedence.
- `backend/vitest.config.e2e.ts` explicitly reads `.env.test.local`, requires `NODE_ENV=test`, and can override the test URL with `NEXORA_E2E_DATABASE_URL`. It refuses a test target that matches the development target.
- `backend/test/scripts/push-test-db.mjs` is an E2E-only helper. It reads both environment files, validates that the test target differs from development, and would invoke `prisma db push` against the test target. It was not executed.
- There is no application code that automatically selects `.env.test.local` for a normal `start` or `start:dev` process.

Therefore, a normal development backend started without an explicit process-level override connects to the Supabase target in `backend/.env`, not to `localhost:5432/nexora_e2e_test`.

## 2. Expected schema from Prisma and migrations

The current Prisma schema expects the following password-recovery fields and relation:

- `users.password_changed_at`, nullable `TIMESTAMP(6)`.
- `users.token_version`, non-null `INTEGER` with default `0`.
- `password_reset_tokens` with `id`, `user_id`, unique `token_hash`, `expires_at`, nullable `used_at`, and `created_at`.
- A foreign key from `password_reset_tokens.user_id` to `users.id` with cascading user deletion.
- Indexes on reset-token `user_id` and `expires_at`, plus the unique token-hash constraint.

The repository migrations are additive:

1. `20261126230000_add_workflow_controls/migration.sql`
   - Adds `workflows.is_active` with a safe `true` default.
   - Adds nullable `workflow_transitions.allowed_role_id`, its index and its role foreign key.
2. `20261129120000_add_password_reset_tokens/migration.sql`
   - Adds nullable `users.password_changed_at`.
   - Creates `password_reset_tokens`, indexes, uniqueness and the cascading user foreign key.
3. `20261129123000_add_user_token_version/migration.sql`
   - Adds non-null `users.token_version` with default `0`, preserving existing users.

There is no initial/historical baseline migration in the repository that independently proves the pre-existing database schema and `_prisma_migrations` records are aligned.

## 3. Physical database findings

No physical database queries were performed. Consequently, the following are **unverified** for the Supabase target:

- Whether `users.password_changed_at` exists.
- Whether `users.token_version` exists.
- Whether `password_reset_tokens` exists.
- Whether its indexes, unique constraint and foreign key exist.
- Whether `workflows.is_active` and `workflow_transitions.allowed_role_id` exist.
- Whether `_prisma_migrations` exists and which migrations are recorded as applied, rolled back or failed.
- Whether the database reached by the previous failing process was the same Supabase target resolved from the current `.env`.

No user rows, password hashes, tokens or other application data were accessed.

## 4. Diagnosis of `password_changed_at` error

The application and generated Prisma client select `users.password_changed_at`, but the PostgreSQL server returned:

```text
column users.password_changed_at does not exist
```

The error establishes that the database connection used by that failing process did not expose the expected column at query time. Based on the repository, the most likely category is **schema missing the password-recovery migration**, but it is not yet possible to distinguish safely among these causes:

- the Supabase database is missing `20261129120000_add_password_reset_tokens`;
- the migration SQL was applied manually but migration history is missing or inconsistent;
- migration history claims it was applied while the physical schema is incomplete;
- the failing backend used a different `DATABASE_URL` than the current `.env`;
- an incomplete or incompatible pre-existing baseline prevented the additive migration from being applied.

The correct classification is therefore: **unresolved schema drift / target-history mismatch; physical state not verified**.

## 5. Safe read-only commands for operator verification

Run these from normal PowerShell only after independently confirming that the connection target is the intended isolated staging or Neon branch. Do not paste the connection string or query output containing secrets into chat. These queries return metadata only and no application rows.

```powershell
cd C:\business-operations-platform\backend

# Confirm only sanitized target metadata; do not echo DATABASE_URL.
node -e "const u=new URL(process.env.DATABASE_URL); console.log({protocol:u.protocol,host:u.hostname,port:u.port||'5432',database:u.pathname.slice(1),sslmode:u.searchParams.get('sslmode')||'unspecified'});"

# Read-only catalog inspection. psql obtains DATABASE_URL from the process environment.
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -P pager=off -c "SELECT current_database() AS database_name, current_user AS database_user, inet_server_addr() AS server_address, inet_server_port() AS server_port;"
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -P pager=off -c "SELECT table_schema, table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND ((table_name='users' AND column_name IN ('password_changed_at','token_version')) OR table_name='password_reset_tokens') ORDER BY table_name, ordinal_position;"
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -P pager=off -c "SELECT table_name, constraint_name, constraint_type FROM information_schema.table_constraints WHERE table_schema='public' AND table_name IN ('users','password_reset_tokens') ORDER BY table_name, constraint_name;"
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -P pager=off -c "SELECT schemaname, tablename, indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename IN ('users','password_reset_tokens') ORDER BY tablename, indexname;"
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -P pager=off -c "SELECT migration_name, finished_at, rolled_back_at, started_at FROM _prisma_migrations ORDER BY started_at;"
```

For the actual deployment target, use a Neon branch or staging database first. Do not run these commands against Supabase merely to make this audit appear complete.

## 6. Safe remediation recommendation

After the metadata-only inspection establishes the target and state:

1. Create a Neon branch, backup or equivalent recovery point.
2. Compare the physical schema and `_prisma_migrations` records with all three repository migrations.
3. If the database predates Prisma migrations, establish a reviewed baseline from the actual schema. Do not mark migrations as applied without evidence that their objects already exist.
4. Apply the missing additive migrations in staging with `npx prisma migrate deploy`, never `prisma db push`.
5. Verify the columns, table, constraints, indexes, application startup and `/health` on staging.
6. Repeat the reviewed migration procedure against the intended Neon database during an approved release window.
7. Run password recovery and JWT-invalidation smoke tests only after the schema is confirmed.

No remediation was executed by this investigation.

## 7. Is a migration baseline required?

**Yes, a baseline review is required before staging migration testing.** The repository has only additive migrations and no initial migration representing the pre-existing application schema. If the target database was created outside this migration history, Prisma cannot safely infer that its recorded history matches its physical objects. An operator must reconcile the existing schema and `_prisma_migrations` table before deciding whether to baseline, resolve an already-applied migration, or deploy the pending migrations.

This is a migration-history decision, not permission to run `migrate resolve` blindly. No resolve or deploy command should be run until the physical inspection and recovery point exist.

## 8. Remaining unverified findings

- The current physical Supabase schema and migration history.
- The exact database used by the process that emitted the missing-column error, if its environment differed from the current `backend/.env`.
- Whether any migration partially applied or failed.
- Whether the target database is suitable for staging or production deployment.
- Live Neon, Render, Resend and browser integration.

## Final decision

**STOP — MORE INVESTIGATION REQUIRED**

The normal development target is a Supabase pooler database, while the isolated E2E target is local PostgreSQL. The requested catalog evidence cannot be safely established without querying the Supabase target. Proceed only after an authorized operator supplies read-only metadata from the intended staging/Neon branch or confirms a safe isolated target for inspection.
