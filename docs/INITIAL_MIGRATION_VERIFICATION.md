# Nexora Initial Migration Static Verification

Verification date: 2026-11-30  
Scope: static repository inspection only. No SQL was executed, no database was accessed, and no migration or `db push` command was run.

## Final recommendation

**STATIC VERIFICATION PASSED — READY FOR ISOLATED STAGING**

The initial migration structurally matches the historical pre-additive Prisma schema from Git commit `5e92f4f72130ed80675c1a2b4ef8194bb0302521`. It creates all 16 historical models and does not duplicate objects from the three later migrations.

This is not a substitute for PostgreSQL execution. Staging must still verify SQL parsing, `gen_random_uuid()` availability, foreign-key creation, migration bookkeeping and application behavior. The six historical CHECK constraints remain intentionally unresolved and excluded.

## Sources compared

- Historical schema: `5e92f4f72130ed80675c1a2b4ef8194bb0302521:backend/prisma/schema.prisma`
- Current schema: `backend/prisma/schema.prisma`
- Initial SQL: `backend/prisma/migrations/20261006010000_initial_schema/migration.sql`
- Existing additive migrations:
  - `20261126230000_add_workflow_controls/migration.sql`
  - `20261129120000_add_password_reset_tokens/migration.sql`
  - `20261129123000_add_user_token_version/migration.sql`

## 1. Model/table comparison

All 16 historical Prisma models have exactly one corresponding SQL table. No historical model is missing and no extra application table is present in the initial migration.

| Historical model | SQL table | Result |
|---|---|---|
| `approvals` | `approvals` | Exact |
| `audit_logs` | `audit_logs` | Exact |
| `departments` | `departments` | Exact |
| `notifications` | `notifications` | Exact |
| `organization_members` | `organization_members` | Exact |
| `organizations` | `organizations` | Exact |
| `permissions` | `permissions` | Exact |
| `projects` | `projects` | Exact |
| `requests` | `requests` | Exact |
| `role_permissions` | `role_permissions` | Exact |
| `roles` | `roles` | Exact |
| `tasks` | `tasks` | Exact |
| `users` | `users` | Exact |
| `workflow_states` | `workflow_states` | Exact |
| `workflow_transitions` | `workflow_transitions` | Exact |
| `workflows` | `workflows` | Exact |

## 2. Column comparison

Every historical scalar field was checked for name, PostgreSQL type, nullability, default and primary-key status. No missing or extra historical column was found, and no type/default/nullability mismatch was identified.

| Model | Columns verified | Defaults verified | Primary key |
|---|---|---|---|
| `approvals` | `id`, `request_id`, `approver_id`, `status`, `comment`, `created_at`, `updated_at` | UUID generation; `status='pending'`; timestamps `CURRENT_TIMESTAMP` | `id` |
| `audit_logs` | `id`, `organization_id`, `user_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at` | UUID generation; JSON `{}`; timestamp | `id` |
| `departments` | `id`, `organization_id`, `name`, `description` | UUID generation | `id` |
| `notifications` | `id`, `user_id`, `type`, `title`, `message`, `is_read`, `created_at` | UUID generation; `is_read=false`; timestamp | `id` |
| `organization_members` | `id`, `organization_id`, `user_id`, `role_id`, `department_id`, `manager_id`, `status`, `joined_at` | UUID generation; `status='active'`; timestamp | `id` |
| `organizations` | `id`, `name`, `email`, `phone`, `website`, `industry`, `size`, `created_at`, `updated_at` | UUID generation; timestamps | `id` |
| `permissions` | `id`, `name`, `description` | UUID generation | `id` |
| `projects` | `id`, `organization_id`, `name`, `description`, `created_by`, `manager_id`, `status`, `start_date`, `deadline`, `created_at`, `updated_at` | UUID generation; `status='planned'`; timestamps | `id` |
| `requests` | `id`, `organization_id`, `workflow_id`, `created_by`, `current_state_id`, `title`, `description`, `data`, `created_at`, `updated_at` | UUID generation; JSON `{}`; timestamps | `id` |
| `role_permissions` | `role_id`, `permission_id` | None | `(role_id, permission_id)` |
| `roles` | `id`, `organization_id`, `name`, `description`, `created_at` | UUID generation; timestamp | `id` |
| `tasks` | `id`, `project_id`, `created_by`, `assigned_to`, `title`, `description`, `status`, `priority`, `deadline`, `created_at`, `updated_at` | UUID generation; `status='todo'`; `priority='medium'`; timestamps | `id` |
| `users` | `id`, `name`, `email`, `password_hash`, `created_at`, `updated_at` | UUID generation; timestamps | `id` |
| `workflow_states` | `id`, `workflow_id`, `name`, `position`, `is_initial`, `is_final` | UUID generation; booleans `false` | `id` |
| `workflow_transitions` | `id`, `workflow_id`, `from_state_id`, `to_state_id`, `name`, `created_at` | UUID generation; timestamp | `id` |
| `workflows` | `id`, `organization_id`, `name`, `description`, `entity_type`, `created_by`, `created_at`, `updated_at` | UUID generation; timestamps | `id` |

Type mappings verified include UUID fields, `VARCHAR` lengths, `TEXT`, `DATE`, `TIMESTAMP(6)`, `BOOLEAN`, `INTEGER` and `JSONB`.

The following current-schema additions are correctly absent from the initial migration: `users.password_changed_at`, `users.token_version`, `password_reset_tokens`, `workflows.is_active` and `workflow_transitions.allowed_role_id`.

## 3. Relation and foreign-key comparison

The initial migration contains 30 foreign-key constraints. The workflow-controls and password-reset migrations add one each, for 32 total. Every historical relation scalar field has the expected referenced table and `id` column.

| Relation group | Foreign keys verified | Delete behavior |
|---|---|---|
| Roles/departments | roles → organizations; departments → organizations | Non-cascading |
| Memberships | department, manager self-reference, organization, role and user | Non-cascading; nullable relations remain nullable |
| Role permissions | permission and role | Cascade |
| Workflows | creator → users; organization → organizations | Non-cascading |
| Workflow states | workflow → workflows | Cascade |
| Workflow transitions | from state, to state, workflow | State relations non-cascading; workflow cascade |
| Projects | creator, optional manager and organization | Non-cascading |
| Tasks | optional assignee, creator and project | Project cascade; user relations non-cascading |
| Requests | creator, current state, organization and workflow | Non-cascading |
| Approvals | approver and request | Request cascade; approver non-cascading |
| Notifications | user | Cascade |
| Audit logs | organization and optional user | Non-cascading |

All foreign keys use the historical Prisma relation map names. The SQL creates every table before adding foreign keys, so self-reference and workflow/request dependency ordering are structurally safe.

`ON UPDATE NO ACTION` is used consistently with the historical relation mappings. Required non-cascading relations use `ON DELETE RESTRICT`; optional non-cascading relations use `ON DELETE SET NULL`. The eight explicit `CASCADE` relationships are preserved. No additional cascade was introduced.

## 4. Unique constraints and indexes

The initial SQL contains:

- 9 explicitly created unique indexes:
  - `users_email_key`
  - `permissions_name_key`
  - `uq_departments_organization_name`
  - `uq_members_organization_user`
  - `uq_roles_organization_name`
  - `uq_workflows_organization_name`
  - `uq_workflow_states_name`
  - `uq_workflow_states_position`
  - `uq_workflow_transition`
- 1 composite primary key: `pk_role_permissions`.
- 34 non-unique indexes matching the historical `@@index` declarations.

No expected unique constraint or index is missing. No unrequested index was found.

## 5. Later-migration compatibility

The existing migrations can follow the initial migration without duplicate-object conflicts under the intended sequence:

```text
20261006010000_initial_schema
20261126230000_add_workflow_controls
20261129120000_add_password_reset_tokens
20261129123000_add_user_token_version
```

Static checks confirmed the initial SQL contains none of these later object identifiers as SQL identifiers:

- `is_active`
- `allowed_role_id`
- `password_changed_at`
- `password_reset_tokens`
- `token_version`

The initial migration creates the prerequisite historical `users`, `workflows`, `workflow_transitions` and `roles` tables required by the later `ALTER TABLE` and foreign-key statements.

The initial migration contains 23 corrected foreign-key actions, and the workflow-controls migration contains the one correction for `fk_transitions_allowed_role`. The password-reset and token-version migrations were not modified. Across all four migrations, 32 foreign keys are represented.

## 6. SQL syntax and dependency-order review

Static structural checks confirmed:

- 16 `CREATE TABLE` statements.
- Primary keys are declared during table creation.
- Unique indexes and regular indexes are created after tables exist.
- Foreign keys are added after all tables exist.
- All referenced tables and columns exist in the initial table set.
- No later-migration table or column is created.
- No destructive statement (`DROP`, `TRUNCATE`, `DELETE`) is present.
- No extension creation statement is present.

No PostgreSQL parser or database execution was used, so final SQL syntax and transactional behavior still require isolated staging execution.

## 7. `gen_random_uuid()` requirement

The historical Prisma schema uses `dbgenerated("gen_random_uuid()")` for UUID primary keys. The initial SQL preserves that function call and does not install an extension automatically.

The target PostgreSQL environment must provide `gen_random_uuid()` before migration execution. This availability check remains a staging prerequisite and was not performed because database access was prohibited.

## 8. Unresolved CHECK constraints

Prisma warning comments identify CHECK constraints on:

- `approvals`
- `organization_members`
- `projects`
- `tasks`
- `workflow_states`
- `workflow_transitions`

Their exact predicates are not present in Git history or the checked-in migration SQL. They are intentionally excluded from the initial migration. DTO validation and service checks are not treated as database CHECK implementations. A staging/database owner must recover or explicitly accept this limitation before production deployment.

## Final result

No missing historical tables, columns, defaults, primary keys, foreign keys, unique constraints or indexes were identified by static comparison. The previous 24 foreign-key action discrepancies are addressed as 23 corrections in the initial migration and one correction in the workflow-controls migration. The only unresolved items are the six unrecovered CHECK predicates, PostgreSQL parser execution, and `gen_random_uuid()` availability in the target environment.

**STATIC VERIFICATION PASSED — READY FOR ISOLATED STAGING**
