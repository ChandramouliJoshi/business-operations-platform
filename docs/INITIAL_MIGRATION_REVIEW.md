# Nexora Initial Migration Review

Review date: 2026-11-30  
Migration: `backend/prisma/migrations/20261006010000_initial_schema/migration.sql`  
Mode: static repository review only. No database or Prisma migration command was executed.

## Historical source

The migration is reconstructed from Git commit `5e92f4f72130ed80675c1a2b4ef8194bb0302521` (`fixed db issue`), specifically `backend/prisma/schema.prisma` at that commit. That schema is the authoritative pre-additive source identified by Git history. The current schema diff shows only the later workflow-control, password-recovery and token-version additions.

## Tables created

The migration creates all 16 historical core tables:

1. `users`
2. `organizations`
3. `permissions`
4. `roles`
5. `departments`
6. `organization_members`
7. `role_permissions`
8. `workflows`
9. `workflow_states`
10. `workflow_transitions`
11. `projects`
12. `tasks`
13. `requests`
14. `approvals`
15. `notifications`
16. `audit_logs`

All historical model columns, PostgreSQL scalar types, UUID defaults, timestamp defaults, nullability and primary keys are represented. The historical schema contains no Prisma enum declarations; domain statuses and priorities remain `VARCHAR` columns with their historical defaults.

## Indexes and uniqueness

The migration includes the historical unique constraints/indexes:

- `users_email_key`
- `permissions_name_key`
- `uq_departments_organization_name`
- `uq_members_organization_user`
- `uq_roles_organization_name`
- `uq_workflows_organization_name`
- `uq_workflow_states_name`
- `uq_workflow_states_position`
- `uq_workflow_transition`
- `pk_role_permissions`

It also includes the historical indexes for organizations/memberships, roles, workflows/states/transitions, projects, tasks, requests, approvals, notifications and audit logs, using the names specified by the Prisma schema.

## Foreign-key dependencies

All tables are created before foreign keys are added. This avoids ordering problems for the organization membership self-reference and the workflow/request graph.

The migration includes the historical relation mappings and actions, including:

- cascading deletes for role-permission links;
- cascading deletes from workflows to states/transitions;
- cascading deletes from projects to tasks;
- cascading deletes from requests to approvals;
- cascading deletes from users to notifications;
- `RESTRICT` for required non-cascading relations and `SET NULL` for optional non-cascading relations, matching Prisma defaults;
- self-referencing `organization_members.manager_id`.

Foreign-key names follow the `map` names in the historical Prisma schema.

## Deliberately excluded later objects

These objects are intentionally absent from the initial migration because existing migrations create them:

| Existing migration | Excluded objects |
|---|---|
| `20261126230000_add_workflow_controls` | `workflows.is_active`; `workflow_transitions.allowed_role_id`; `idx_transitions_allowed_role_id`; `fk_transitions_allowed_role` |
| `20261129120000_add_password_reset_tokens` | `users.password_changed_at`; `password_reset_tokens`; its unique index, user index, expiry index and user foreign key |
| `20261129123000_add_user_token_version` | `users.token_version` |

The initial migration contains 23 corrected non-cascading foreign-key actions. The workflow-controls migration contains the one additional correction for `fk_transitions_allowed_role`. Eight explicit `CASCADE` relationships remain unchanged, for 32 total foreign keys. The password-reset and token-version migrations were not modified, renamed, deleted or reordered.

## CHECK-constraint limitation

Prisma warning comments identify six historical models as containing database CHECK constraints:

- `approvals`
- `organization_members`
- `projects`
- `tasks`
- `workflow_states`
- `workflow_transitions`

The original predicates are not present in Git history or the checked-in migration SQL. The initial migration therefore contains no CHECK constraints for these models. This is deliberate: no predicate was invented from DTOs or frontend validation. The limitation must be resolved from an authorized schema export or accepted explicitly before production use if those database checks are required.

## Remaining assumptions

- PostgreSQL provides `gen_random_uuid()`. The migration does not create an extension automatically. The target operator must confirm function availability in the approved staging environment.
- The historical Prisma schema is the source of truth for the core object layout, but no physical database comparison was performed.
- PostgreSQL accepts the explicit constraint and index names and the dependency order used here.
- No untracked manually created database objects are represented; this migration only covers the repository schema.

## Static review performed

- Confirmed the migration creates 16 tables, matching the historical model count.
- Confirmed `users`, `workflows` and `workflow_transitions` are present in the initial schema.
- Confirmed later workflow-control, password-recovery and token-version objects are absent.
- Confirmed tables are created before foreign keys.
- Confirmed no `CHECK` predicates were introduced.
- Confirmed 23 initial-migration foreign-key actions use Prisma-compatible `RESTRICT`/`SET NULL` behavior.
- Confirmed `fk_transitions_allowed_role` uses Prisma-compatible `SET NULL` behavior in the workflow-controls migration.
- Confirmed eight explicit `CASCADE` relationships remain unchanged and 32 foreign keys are represented across all migrations.
- Confirmed the password-reset and token-version migrations remain unchanged.

No SQL was executed. No database was accessed.

## Verification still required in isolated staging

After the migration is reviewed by a human, use only an empty disposable Neon branch or isolated PostgreSQL database:

```powershell
cd C:\business-operations-platform\backend
npx prisma validate --schema prisma/schema.prisma
npx prisma generate --schema prisma/schema.prisma
npx prisma migrate deploy --schema prisma/schema.prisma
npm run build
npm test
npm run test:e2e
```

These commands were **not executed** for this task. Before `migrate deploy`, verify the target is empty and isolated, confirm UUID function availability, and obtain approval for the migration operation. Afterward, verify all 17 current tables and the three additive migrations' columns/relations, then run application and tenant-isolation smoke tests.
