# Nexora Initial Migration Design

Assessment date: 2026-11-30  
Scope: read-only Git history and repository inspection. No branch was checked out, no files were modified other than this document, and no database or Prisma command was executed.

## Conclusion

**HISTORICAL SCHEMA RECONSTRUCTED — READY TO DESIGN INITIAL MIGRATION**

Git contains a trustworthy repository-level pre-additive Prisma schema. Commit `5e92f4f` (`fixed db issue`, 2026-10-06) introduced the complete core schema at `backend/prisma/schema.prisma`. The current schema differs from that historical schema only through the workflow-control, password-recovery and token-version changes documented below.

The exact SQL predicates for several database CHECK constraints remain unavailable in Git. That is a design review item before SQL is generated, but it does not prevent reconstructing the tables, columns, relations, defaults, uniqueness and indexes.

## 1. Historical Git evidence

Read-only history inspection found:

```text
5e92f4f fixed db issue
a6e2415 Agent host session ... - baseline checkpoint
d4440a3 Agent host session ... - baseline checkpoint
fc87344 chore: complete production readiness verification
69051c3 feat: implement secure auth and password recovery
```

Relevant evidence:

- `5e92f4f` contains `backend/prisma/schema.prisma` and no migration directory. Its schema contains the 16 core models listed below.
- `fc87344` adds `20261126230000_add_workflow_controls/migration.sql` and changes the schema only for `workflows.is_active`, `workflow_transitions.allowed_role_id`, its relation and index.
- `69051c3` adds the two password-recovery migrations and changes the schema only for `users.password_changed_at`, `users.token_version`, `password_reset_tokens`, its relation and indexes.
- No earlier Prisma migration directory exists in the inspected Git history.
- `db schema.pdf` is present in the early repository history, but it is a documentation/schema artifact rather than executable migration SQL. It does not supply the missing migration history or recover the undocumented CHECK predicates.

The historical schema was compared directly with the current schema using Git. The diff contains only the later feature objects described above; no core model, base column, relation, unique constraint or index was added between the historical and current schema outside those increments.

## 2. Reconstructed pre-additive schema

The pre-additive schema is the schema from `5e92f4f:backend/prisma/schema.prisma`. It contains 16 models and no Prisma enum declarations. Status, priority and similar domain values are `VARCHAR` fields with application/DTO validation and defaults.

### Core identity and organization models

| Model/table | Columns and defaults | Relations / foreign keys | Unique constraints and indexes |
|---|---|---|---|
| `users` | `id UUID` generated primary key; `name VARCHAR(255)`; unique `email VARCHAR(255)`; `password_hash`; `created_at`, `updated_at` timestamps default `now()` | Parent of memberships, projects, tasks, requests, approvals, notifications and workflows | Unique `email` |
| `organizations` | `id UUID` generated primary key; `name VARCHAR(255)`; nullable `email VARCHAR(255)`, `phone VARCHAR(50)`, `website VARCHAR(255)`, `industry VARCHAR(100)`, `size VARCHAR(50)`; created/updated timestamps | Parent of departments, memberships, projects, requests, roles, workflows and audit logs | No additional model-level unique/index declaration |
| `roles` | `id UUID`; `organization_id UUID`; `name VARCHAR(100)`; nullable description; `created_at` | `organization_id → organizations.id`; parent of memberships and role permissions | Unique `(organization_id, name)`; index organization |
| `permissions` | `id UUID`; unique `name VARCHAR(150)`; nullable description | Parent of role permissions | Unique `name` |
| `role_permissions` | `role_id UUID`, `permission_id UUID` composite key | `role_id → roles.id` cascade; `permission_id → permissions.id` cascade | Composite primary key `(role_id, permission_id)`; permission index |
| `departments` | `id UUID`; `organization_id UUID`; `name VARCHAR(100)`; nullable description | `organization_id → organizations.id` | Unique `(organization_id, name)`; organization index |
| `organization_members` | `id UUID`; organization/user/role UUIDs; nullable department and manager UUIDs; status default `active`; `joined_at` default `now()` | Organization, user, role, optional department and self-referencing manager relations | Unique `(organization_id, user_id)`; indexes department, manager, organization, role and user |

### Work-management models

| Model/table | Columns and defaults | Relations / foreign keys | Unique constraints and indexes |
|---|---|---|---|
| `projects` | `id UUID`; organization/name/created-by UUIDs; nullable manager UUID; nullable description; status default `planned`; nullable `start_date`/`deadline` dates; created/updated timestamps | organization; creator user; optional manager user; parent of tasks | Indexes created-by, manager and organization |
| `tasks` | `id UUID`; project/created-by UUIDs; nullable assignee UUID; title; nullable description; status default `todo`; priority default `medium`; nullable deadline; created/updated timestamps | project with cascade delete; creator user; optional assignee user | Indexes assignee, creator, project and status |

### Workflow and operations models

| Model/table | Columns and defaults | Relations / foreign keys | Unique constraints and indexes |
|---|---|---|---|
| `workflows` | `id UUID`; organization/name/entity-type/created-by UUID or text fields; nullable description; created/updated timestamps | organization and creator user; parent of states, transitions and requests | Unique `(organization_id, name)`; indexes creator and organization |
| `workflow_states` | `id UUID`; workflow UUID; name; position; `is_initial` and `is_final` default `false` | workflow with cascade delete; parent of requests and transitions | Unique `(workflow_id, name)` and `(workflow_id, position)`; workflow index |
| `workflow_transitions` | `id UUID`; workflow/from-state/to-state UUIDs; name; created timestamp | workflow with cascade delete; from/to workflow states | Unique `(workflow_id, from_state_id, to_state_id)`; indexes from-state, to-state and workflow |
| `requests` | `id UUID`; organization/workflow/created-by/current-state UUIDs; title; nullable description; JSON `data` default `{}`; created/updated timestamps | organization, workflow, creator user and current workflow state; parent of approvals | Indexes creator, current state, organization and workflow |
| `approvals` | `id UUID`; request/approver UUIDs; status default `pending`; nullable comment; created/updated timestamps | request with cascade delete; approver user | Indexes request, approver and status |

### Platform and audit model

| Model/table | Columns and defaults | Relations / foreign keys | Unique constraints and indexes |
|---|---|---|---|
| `notifications` | `id UUID`; user UUID; type/title/message; `is_read` default `false`; created timestamp | user with cascade delete | Indexes user and `(user_id, is_read)` |
| `audit_logs` | `id UUID`; organization UUID; nullable user/entity UUIDs; action/entity type; nullable entity ID; JSON metadata default `{}`; created timestamp | organization and optional user | Indexes created time, entity pair, organization and user |

The historical schema therefore already contained **`users`, `workflows` and `workflow_transitions`**. The additive migrations correctly assume those tables pre-exist.

## 3. Historical versus current schema

The exact Git diff from `5e92f4f` to the current schema is:

### Workflow controls — introduced by `20261126230000_add_workflow_controls`

- `workflows.is_active BOOLEAN NOT NULL DEFAULT true`.
- `workflow_transitions.allowed_role_id UUID NULL`.
- Relation from `workflow_transitions.allowed_role_id` to `roles.id` using `fk_transitions_allowed_role`.
- Reverse Prisma relation on `roles`.
- Index `idx_transitions_allowed_role_id`.

### Password recovery — introduced by `20261129120000_add_password_reset_tokens`

- `users.password_changed_at TIMESTAMP(6) NULL`.
- New `password_reset_tokens` table with:
  - generated UUID primary key;
  - `user_id UUID NOT NULL`;
  - `token_hash VARCHAR(64) NOT NULL`;
  - `expires_at TIMESTAMP(6) NOT NULL`;
  - nullable `used_at`;
  - `created_at` default `CURRENT_TIMESTAMP`;
  - unique token-hash index;
  - user and expiry indexes;
  - cascading foreign key to `users.id`.
- Reverse Prisma relation on `users`.

### JWT invalidation — introduced by `20261129123000_add_user_token_version`

- `users.token_version INTEGER NOT NULL DEFAULT 0`.

The proposed initial migration must not include any of these later objects if the three existing additive migrations remain in the sequence. Otherwise `migrate deploy` would attempt duplicate columns, tables, indexes or constraints.

## 4. Check-constraint findings

The historical and current Prisma schema include the generated warning comment about database CHECK constraints on:

- `approvals`
- `organization_members`
- `projects`
- `tasks`
- `workflow_states`
- `workflow_transitions`

Repository findings:

- No checked-in migration contains a `CHECK (...)` definition.
- No separate SQL snapshot in the inspected Prisma history defines those predicates.
- DTO validation and service logic define some allowed values, such as project status, task status and task priority, but that is not equivalent to a database CHECK constraint.
- The comment proves Prisma encountered or expected additional check-constraint setup during schema introspection, but Git does not preserve the exact predicates.

Therefore, the initial migration design must explicitly decide whether to recover those predicates from an authorized schema export or omit them with a documented decision. Do not invent predicates from frontend or DTO values, and do not claim they are implemented in SQL until verified.

## 5. Proposed initial migration design

The historical schema is suitable as the source for a complete initial migration. A timestamp preceding the first existing migration is required; a proposed name is:

```text
20261006010000_initial_schema
```

The exact timestamp should be agreed before creation and then treated as immutable. It only needs to sort before `20261126230000_add_workflow_controls`.

The initial migration should create, in dependency-safe order:

1. `organizations`, `users`, `permissions`.
2. `roles`, `departments`.
3. `role_permissions` and `organization_members`.
4. `workflows`, `workflow_states`, `workflow_transitions`.
5. `projects`, `tasks`.
6. `requests`, `approvals`.
7. `notifications`, `audit_logs`.

The exact SQL must include the historical model columns, PostgreSQL types, generated UUID defaults, timestamp defaults, nullability, primary keys, unique constraints, indexes and all relations represented by the historical schema. Self-referencing and cyclic relationships may require creating tables first and adding some foreign keys afterward within the same migration.

The three existing migrations then remain unchanged and execute in their current order:

```text
20261006010000_initial_schema
20261126230000_add_workflow_controls
20261129120000_add_password_reset_tokens
20261129123000_add_user_token_version
```

No migration SQL was created or modified by this investigation.

## 6. Remaining uncertainties

- The exact SQL bodies of the six documented CHECK constraints are not present in Git.
- The historical schema is trustworthy as a repository artifact, but this investigation did not connect to or compare it with any physical database.
- The original database may have had extensions or manually created objects not represented in `schema.prisma`; `gen_random_uuid()` availability must be verified in the authorized staging database.
- The initial migration must be reviewed for PostgreSQL identifier naming and foreign-key creation order before staging.
- No `migrate deploy`, `migrate diff`, `prisma validate`, database inspection or E2E test was executed for this task.

## 7. Exact staging verification plan

The following is a future plan only. It was **NOT EXECUTED**.

1. Create an empty disposable Neon branch or isolated PostgreSQL database. Do not use Supabase or the development database.
2. Add the reviewed initial migration at a timestamp earlier than `20261126230000`.
3. Run repository-only review of the generated SQL, checking that the initial migration excludes all later feature objects.
4. Set `DATABASE_URL` only in the staging process environment without printing it.
5. Run:

   ```powershell
   cd C:\business-operations-platform\backend
   npx prisma validate --schema prisma/schema.prisma
   npx prisma generate --schema prisma/schema.prisma
   npx prisma migrate deploy --schema prisma/schema.prisma
   npm run build
   npm test
   npm run test:e2e
   ```

6. Verify metadata for all 17 current tables, columns, defaults, primary keys, foreign keys, unique constraints and indexes.
7. Verify `/health`, registration/login, organization creation, tenant isolation, project/task CRUD, RBAC, workflows, requests/approvals, notifications, audit logs, password reset and JWT invalidation.
8. Record the migration table and test results before considering the sequence suitable for the new Neon deployment.

No command in this section was executed during the investigation.

## Final conclusion

**HISTORICAL SCHEMA RECONSTRUCTED — READY TO DESIGN INITIAL MIGRATION**
