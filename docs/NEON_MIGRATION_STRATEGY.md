# Nexora Fresh Neon Migration Strategy

Assessment date: 2026-11-30  
Scope: repository-only inspection. No database was accessed and no Prisma command, migration, `db push`, schema edit or SQL edit was executed.

## Conclusion

**INITIAL MIGRATION/BASELINE REQUIRED**

The current migration directory cannot initialize an empty PostgreSQL database. It contains three additive migrations, but no initial migration that creates the core Nexora schema. A reviewed initial migration or an equivalent reviewed fresh-database initialization strategy must be established before using a new Neon database.

## 1. Migration completeness assessment

### Prisma configuration

The repository contains `backend/prisma7.config.ts`, not `backend/prisma.config.ts`. It points Prisma to:

- Schema: `prisma/schema.prisma`
- Migration directory: `prisma/migrations`
- Datasource URL: `process.env.DATABASE_URL`

`backend/package.json` contains `build`, `start:prod`, `test:e2e` and the test-only `db:push:test` script, but no production migration-deploy script. The test helper invokes `prisma db push` only for an isolated E2E target and is not an appropriate Neon deployment procedure.

### Migration folders present

| Order | Migration | Objects created or changed |
|---:|---|---|
| 1 | `20261126230000_add_workflow_controls` | Adds `workflows.is_active`; adds `workflow_transitions.allowed_role_id`, index and role foreign key |
| 2 | `20261129120000_add_password_reset_tokens` | Adds `users.password_changed_at`; creates `password_reset_tokens`, indexes, unique token-hash constraint and user foreign key |
| 3 | `20261129123000_add_user_token_version` | Adds `users.token_version` with default `0` |

No migration creates `users`, `organizations`, `projects`, `tasks`, roles, permissions, workflows or the other core tables. No initial migration exists.

### Can the current sequence initialize an empty database?

**No.** On an empty PostgreSQL database, the first migration attempts `ALTER TABLE "workflows"` and `ALTER TABLE "workflow_transitions"` before either table exists. The sequence fails immediately. Even if that first migration were skipped, the second expects `users` to exist. Only `password_reset_tokens` is fully created by a migration, and it depends on `users` already existing.

## 2. Model-by-model comparison

The Prisma schema defines 17 models. The “creation migration” column describes the repository evidence; it does not claim that an external database has those tables.

| Model/table | Creation migration in repository | Column coverage | Relations / foreign keys | Unique constraints and indexes |
|---|---|---|---|---|
| `approvals` | **Missing** | 7 columns: UUID id, request/approver UUIDs, status default `pending`, nullable comment, created/updated timestamps | `approver_id → users.id`; `request_id → requests.id` with cascade delete | Indexes on approver, request and status; no explicit unique constraint |
| `audit_logs` | **Missing** | 8 columns: UUID id, organization/user/entity UUIDs, action/entity type, JSON metadata default `{}`, created timestamp | organization and optional user foreign keys | Indexes on created time, entity pair, organization and user |
| `departments` | **Missing** | 4 columns: UUID id, organization UUID, name, nullable description | `organization_id → organizations.id` | Unique `(organization_id, name)`; organization index |
| `notifications` | **Missing** | 6 columns: UUID id, user UUID, type/title/message, `is_read` default `false`, created timestamp | `user_id → users.id` with cascade delete | Indexes on user and `(user_id, is_read)` |
| `organization_members` | **Missing** | 8 columns: UUID id, organization/user/role UUIDs, nullable department/manager UUIDs, status default `active`, joined timestamp | organization, user, role, optional department and self-referencing manager foreign keys | Unique `(organization_id, user_id)`; indexes on department, manager, organization, role and user |
| `organizations` | **Missing** | 9 columns: UUID id, name, nullable email/phone/website/industry/size, created/updated timestamps | Parent of organization-scoped relations | No model-level unique/index declarations beyond primary key |
| `permissions` | **Missing** | 3 columns: UUID id, unique name, nullable description | Parent of role-permission relation | Unique `name` |
| `projects` | **Missing** | 11 columns: UUID id, organization/name/creator UUIDs, nullable manager UUID, description, status default `planned`, nullable dates, created/updated timestamps | organization, creator user, optional manager user; parent of tasks | Indexes on creator, manager and organization |
| `requests` | **Missing** | 10 columns: UUID id, organization/workflow/creator/current-state UUIDs, title, nullable description, JSON data default `{}`, created/updated timestamps | organization, workflow, creator, current workflow state | Indexes on creator, current state, organization and workflow |
| `role_permissions` | **Missing** | 2 UUID columns: role and permission | `role_id → roles.id` cascade; `permission_id → permissions.id` cascade | Composite primary key `(role_id, permission_id)`; permission index |
| `roles` | **Missing** | 6 columns: UUID id, organization UUID, name, nullable description, created timestamp | organization parent; role members and permissions; optional transition authorization target | Unique `(organization_id, name)`; organization index |
| `tasks` | **Missing** | 10 columns: UUID id, project/creator UUIDs, nullable assignee UUID, title, nullable description, status default `todo`, priority default `medium`, nullable deadline, created/updated timestamps | project with cascade delete; creator user; optional assignee user | Indexes on assignee, creator, project and status |
| `users` | **Missing** | 7 columns: UUID id, name/email/password hash, nullable `password_changed_at`, `token_version` default `0`, created/updated timestamps | Parent of memberships, projects, tasks, requests, approvals, notifications, workflows and reset tokens | Unique `email` |
| `password_reset_tokens` | `20261129120000_add_password_reset_tokens` | Complete 6-column creation is present: UUID id/user, token hash, expiry, nullable used time, created time | `user_id → users.id` cascade | Unique `token_hash`; indexes on user and expiry |
| `workflow_states` | **Missing** | 6 columns: UUID id/workflow, name, position, `is_initial`/`is_final` defaults `false` | workflow with cascade delete; parent of requests and transitions | Unique `(workflow_id, name)` and `(workflow_id, position)`; workflow index |
| `workflow_transitions` | **Missing** | 7 base columns plus nullable `allowed_role_id`; created timestamp | workflow with cascade delete; from/to states; optional role authorization | Unique workflow/from/to tuple; indexes on from state, to state, workflow and allowed role |
| `workflows` | **Missing** | 9 base columns plus `is_active` default `true`; organization/name/entity/creator data and timestamps | organization and creator user; parent of states, transitions and requests | Unique `(organization_id, name)`; indexes on creator and organization |

### Enums

The Prisma schema declares **no Prisma enum types**. Values such as project status, task status, priority, member status and approval status are represented as `VARCHAR` columns with defaults. The repository migration SQL also contains no enum creation statements.

### Defaults, nullability and foreign-key caveat

The comparison above is based on the Prisma schema annotations and the three available SQL files. The schema contains comments indicating that some check constraints require additional migration setup, but no corresponding check-constraint SQL is present in these migration files. A fresh initial migration must explicitly review whether those domain checks are required; they must not be invented or silently omitted without a product/database decision.

## 3. Missing schema objects

The following table-creation objects are absent from migration history:

- Core tables: `users`, `organizations`, `organization_members`, `roles`, `permissions`, `role_permissions`, `departments`.
- Work-management tables: `projects`, `tasks`.
- Workflow tables: `workflows`, `workflow_states`, `workflow_transitions`.
- Operations tables: `requests`, `approvals`.
- Platform tables: `notifications`, `audit_logs`.

Their columns, defaults, nullability, foreign keys and indexes are present in `schema.prisma` but not represented by any checked-in migration SQL. The only complete table creation is `password_reset_tokens`, and it depends on the absent `users` table.

## 4. Evaluation of initialization strategies

### A. Existing migrations are complete

Rejected. They are additive-only and assume core tables already exist. They cannot create a database from empty.

### B. Existing migrations require a reviewed baseline or initial migration

This is the preferred path if the project intends to preserve the current migration sequence. A reviewed initial migration must create the pre-existing core schema, including all 16 tables that are currently missing from migration history. The three existing migrations can then apply in timestamp order, adding workflow controls and password-recovery/JWT-invalidation fields.

However, the initial migration must represent the schema *before* those three additive migrations. It must not include `is_active`, `allowed_role_id`, `password_changed_at`, `token_version` or `password_reset_tokens` if the three existing migrations are retained unchanged, otherwise the later migrations would duplicate objects.

### C. Separate fresh-database initialization strategy

This is a fallback if no trustworthy pre-feature schema snapshot exists. A clean fresh-Neon migration history could be generated from the current schema as one reviewed complete initial migration, but the existing additive migrations could not then be replayed on top of it. That would require a deliberate migration-history transition and documented deployment procedure; it must not be improvised by deleting or renaming migration folders.

### Safest choice

Choose **B** if an approved pre-feature schema can be reconstructed and reviewed. If that schema cannot be reconstructed, pause and use a separately reviewed fresh-database strategy under C rather than guessing a baseline. In both cases, create and review migration SQL before any Neon command is run.

## 5. Proposed fresh-Neon migration sequence

The following is a proposal, not an executed plan:

1. Produce an approved pre-feature schema snapshot from repository history or an authorized schema export. Do not access Supabase for this audit.
2. Create a reviewed initial migration, for example `00000000000000_initial_schema`, containing all core tables, columns, defaults, nullability, foreign keys, indexes, unique constraints and any explicitly approved check constraints.
3. Verify that the initial migration does **not** contain the three later feature increments if those existing migrations are retained.
4. Apply, in order, the existing workflow-controls migration, password-reset migration and token-version migration.
5. Generate the Prisma client and build the backend from the same commit after migration review.
6. Run staging smoke tests: `/health`, registration/login, organization creation, project/task CRUD, permissions, workflow transitions, password reset, token invalidation and tenant isolation.
7. Only after staging succeeds, use the reviewed migration deployment procedure against the new Neon database.

If no pre-feature schema snapshot is available, stop before step 2 and select a separately governed clean-history strategy based on the current schema. Do not mix a current-schema initial migration with the three additive migrations.

## 6. Staging verification procedure

Use a disposable or Neon branch database only. The following commands are examples and are **NOT EXECUTED**:

```powershell
cd C:\business-operations-platform\backend

# Configure DATABASE_URL in the staging process environment only.
# Do not paste or print the connection string.

npx prisma validate --schema prisma/schema.prisma
npx prisma generate --schema prisma/schema.prisma
npx prisma migrate deploy --schema prisma/schema.prisma
npm run build
npm test
npm run test:e2e
```

Before `migrate deploy`, an operator must confirm that the new database is the intended empty Neon branch and that a recovery point exists. For a genuinely empty database, a reviewed initial migration must already be present in the migration directory. Do not substitute `prisma db push` for the reviewed migration sequence.

Post-migration metadata verification should confirm all 17 tables, expected columns, defaults, indexes, unique constraints and foreign keys. Application verification should confirm `/health` reports database availability and that no runtime query references a missing field.

## 7. Rollback and recovery considerations

- Prisma migrations are forward-only; do not assume an automatic down migration exists.
- Take a Neon branch/backup or equivalent recovery point before the first staging or production migration.
- If a migration fails, preserve the error and database state, stop deployment, and inspect the migration transaction/history before retrying.
- Do not manually drop tables, reset the database, or edit `_prisma_migrations` to force progress.
- For a new empty Neon database, the safest recovery from an unrecoverable initialization failure is to discard only that disposable branch and recreate it under an approved procedure; this must never be applied to shared or production data.
- Any baseline or `migrate resolve` decision requires evidence from the actual schema and a reviewed release record.

## 8. Commands that may eventually be used — NOT EXECUTED

The following are placeholders for an authorized staging operator, not actions taken during this inspection:

```powershell
cd C:\business-operations-platform\backend
npx prisma validate --schema prisma/schema.prisma
npx prisma generate --schema prisma/schema.prisma
npx prisma migrate deploy --schema prisma/schema.prisma
npm run build
npm test
npm run test:e2e
```

No command above was executed as part of this documentation task. In particular, no `migrate dev`, `migrate deploy`, `migrate resolve`, `db push`, reset or database connection was performed.

## Remaining decision

The repository does not contain enough migration history to initialize empty Neon safely today. The next required artifact is a reviewed initial migration/baseline strategy that accounts for the existing three additive migrations and the full Prisma schema.

**INITIAL MIGRATION/BASELINE REQUIRED**
