# Nexora Business OS — Database ER Diagram

This diagram is derived from `backend/prisma/schema.prisma`. Names, columns and relationships below reflect the implemented Prisma models; no planned tables are included.

```mermaid
erDiagram
    users {
        uuid id PK
        varchar name
        varchar email UK
        string password_hash
        timestamp password_changed_at
        int token_version
        timestamp created_at
        timestamp updated_at
    }

    organizations {
        uuid id PK
        varchar name
        varchar email
        varchar phone
        varchar website
        varchar industry
        varchar size
        timestamp created_at
        timestamp updated_at
    }

    organization_members {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        uuid role_id FK
        uuid department_id FK
        uuid manager_id FK
        varchar status
        timestamp joined_at
    }

    roles {
        uuid id PK
        uuid organization_id FK
        varchar name
        string description
        timestamp created_at
    }

    permissions {
        uuid id PK
        varchar name UK
        string description
    }

    role_permissions {
        uuid role_id PK, FK
        uuid permission_id PK, FK
    }

    departments {
        uuid id PK
        uuid organization_id FK
        varchar name
        string description
    }

    projects {
        uuid id PK
        uuid organization_id FK
        uuid created_by FK
        uuid manager_id FK
        varchar name
        string description
        varchar status
        date start_date
        date deadline
        timestamp created_at
        timestamp updated_at
    }

    tasks {
        uuid id PK
        uuid project_id FK
        uuid created_by FK
        uuid assigned_to FK
        varchar title
        string description
        varchar status
        varchar priority
        timestamp deadline
        timestamp created_at
        timestamp updated_at
    }

    workflows {
        uuid id PK
        uuid organization_id FK
        uuid created_by FK
        varchar name
        string description
        varchar entity_type
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    workflow_states {
        uuid id PK
        uuid workflow_id FK
        varchar name
        int position
        boolean is_initial
        boolean is_final
    }

    workflow_transitions {
        uuid id PK
        uuid workflow_id FK
        uuid from_state_id FK
        uuid to_state_id FK
        uuid allowed_role_id FK
        varchar name
        timestamp created_at
    }

    requests {
        uuid id PK
        uuid organization_id FK
        uuid workflow_id FK
        uuid created_by FK
        uuid current_state_id FK
        varchar title
        string description
        json data
        timestamp created_at
        timestamp updated_at
    }

    approvals {
        uuid id PK
        uuid request_id FK
        uuid approver_id FK
        varchar status
        string comment
        timestamp created_at
        timestamp updated_at
    }

    notifications {
        uuid id PK
        uuid user_id FK
        varchar type
        varchar title
        string message
        boolean is_read
        timestamp created_at
    }

    audit_logs {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        json metadata
        timestamp created_at
    }

    password_reset_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamp expires_at
        timestamp used_at
        timestamp created_at
    }

    organizations ||--o{ organization_members : has
    users ||--o{ organization_members : joins
    organizations ||--o{ roles : defines
    roles ||--o{ organization_members : assigned_to
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : contains
    organizations ||--o{ departments : contains
    departments o|--o{ organization_members : groups
    organization_members o|--o{ organization_members : manages

    organizations ||--o{ projects : owns
    users ||--o{ projects : creates
    users o|--o{ projects : manages
    projects ||--o{ tasks : contains
    users ||--o{ tasks : creates
    users o|--o{ tasks : assigned_to

    organizations ||--o{ workflows : owns
    users ||--o{ workflows : creates
    workflows ||--o{ workflow_states : defines
    workflows ||--o{ workflow_transitions : defines
    workflow_states ||--o{ workflow_transitions : from_state
    workflow_states ||--o{ workflow_transitions : to_state
    roles o|--o{ workflow_transitions : may_allow

    organizations ||--o{ requests : owns
    workflows ||--o{ requests : governs
    users ||--o{ requests : creates
    workflow_states ||--o{ requests : current_state
    requests ||--o{ approvals : requires
    users ||--o{ approvals : assigned_approver

    users ||--o{ notifications : receives
    organizations ||--o{ audit_logs : records
    users o|--o{ audit_logs : performs
    users ||--o{ password_reset_tokens : receives
```

## Relationship and tenancy notes

- `organizations` is the tenant root. Direct organization-scoped tables include memberships, roles, departments, projects, workflows, requests and audit logs.
- `tasks` do not store `organization_id`; tenant scope is inherited through the organization-owned `projects` row.
- `approvals` do not store `organization_id`; tenant scope is inherited through the organization-owned `requests` row.
- `role_permissions` is the implemented many-to-many join between organization roles and the global permission catalog.
- `organization_members.manager_id` is a self-referencing membership relationship. `department_id` is optional, so members may be unassigned.
- `workflow_transitions.allowed_role_id` is optional. A transition without it has no transition-specific role restriction beyond endpoint permission and membership checks.
- `audit_logs.entity_id` is a polymorphic UUID reference represented by `entity_type` plus `entity_id`; Prisma does not model it as a foreign key to one domain table.
- `password_reset_tokens.token_hash` is the only persisted reset-token value. The raw token is not stored. `users.token_version` supports JWT invalidation after password reset.

## Schema safety boundary

The Prisma schema contains UUID foreign keys, organization-scoped indexes, uniqueness constraints and cascading behavior where defined in the schema. Migration execution and production baseline status are documented in `docs/DATABASE_MIGRATIONS.md`; this document does not authorize or imply database changes.
