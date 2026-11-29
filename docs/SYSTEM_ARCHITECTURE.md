# Nexora Business OS — System Architecture

This document describes the architecture implemented in the repository. It is intentionally limited to the current React/Vite frontend, NestJS API, Prisma data layer and PostgreSQL persistence model. It does not describe planned services that are not present in the codebase.

## Runtime architecture

```mermaid
flowchart LR
    Browser[Browser]
    Frontend[React + Vite frontend\nReact Router, ThemeProvider, AuthProvider]
    Axios[Axios API client\nVITE_API_URL\nJWT from sessionStorage]
    API[NestJS REST API\nValidationPipe + CORS]
    Auth[Auth module\nRegister / Login / Password recovery\nJWT strategy + token version]
    Guard[JwtAuthGuard\nPermissionsGuard\nOrganization membership checks]
    Business[Business modules\nOrganizations, Members, Roles, Departments\nProjects, Tasks\nWorkflows, States, Transitions\nRequests, Approvals\nNotifications, Audit logs, Analytics]
    Prisma[PrismaService / Prisma ORM]
    Postgres[(PostgreSQL)]
    Email[Optional email provider\nResend configuration]

    Browser --> Frontend
    Frontend --> Axios
    Axios -->|HTTP JSON + Bearer JWT| API
    API --> Auth
    API --> Guard
    Guard --> Business
    Auth --> Prisma
    Business --> Prisma
    Prisma --> Postgres
    Auth -. password reset email .-> Email
```

## Frontend

The frontend is a Vite-built React application under `frontend/src`.

- `main.tsx` mounts `BrowserRouter`, `ThemeProvider` and `AuthProvider`.
- `App.tsx` owns public routes, protected routes and the organization workspace route.
- `ProtectedRoute` redirects unauthenticated users to `/login` and preserves the originating location.
- `Dashboard.tsx` is the organization workspace shell. Query-string views render Projects, Team, Operations and Audit Logs surfaces.
- Authentication, organization selection, password recovery, notifications and feature pages call the shared Axios client in `src/lib/api.ts`.
- The Axios request interceptor attaches `nexora_access_token` from `sessionStorage`. A 401 response removes the token and emits `nexora:session-expired`.
- Theme selection and persistence are implemented by `ThemeProvider` and `AppearanceSwitcher`.
- Route-level pages and the dashboard chart are lazy-loaded with `React.lazy`/`Suspense`; Recharts is deferred to the chart chunk.

The frontend is a client application only. It does not enforce authorization; hidden controls are usability behavior, while the backend remains authoritative.

## Backend module boundaries

`backend/src/app.module.ts` composes these NestJS modules:

| Module | Implemented responsibility |
| --- | --- |
| Auth | Registration, login, `/auth/me`, password recovery, bcrypt hashing, JWT issuance and validation |
| Organizations | Organization listing and creation, owner-role initialization and membership creation |
| Members | Organization member listing, detail, role/department changes and removal rules |
| Roles / Permissions | Organization roles, global permission catalog and role-permission associations |
| Departments | Organization-scoped department CRUD and member association validation |
| Projects | Organization-scoped project CRUD, ownership and manager relationships |
| Tasks | Project-scoped task CRUD, assignment, status, priority and due dates |
| Workflows | Workflow CRUD, activation state and organization ownership |
| Workflow States | Ordered initial/final workflow states |
| Workflow Transitions | Directed transitions and optional allowed roles |
| Requests | Workflow-backed request creation, editing, transitions, cancellation and history |
| Approvals | Approval assignment, assigned-user decisions and request transitions |
| Notifications | User-owned notification listing and read/delete mutations |
| Audit Logs | Organization-scoped activity history and entity lookups |
| Analytics | Organization-scoped aggregate and activity data for the dashboard |
| Prisma | Prisma client lifecycle and PostgreSQL access |

Global Nest validation uses `ValidationPipe` with whitelist, forbidden non-whitelisted fields and transformation enabled. Controllers expose REST endpoints beneath `/auth`, `/organizations`, `/notifications`, `/permissions` and `/health`.

## Authentication and authorization

1. Registration validates the password policy in `RegisterDto`, then `AuthService` hashes the password with bcrypt cost 12 before storing it as `users.password_hash`.
2. Login compares the submitted password with the stored hash and issues a one-hour JWT containing `sub`, `email` and `token_version`.
3. `JwtAuthGuard` delegates to `JwtStrategy`. The strategy reloads the user and rejects the token if the user is missing or its token version differs from the database.
4. Password reset tokens are generated with cryptographic random bytes, stored only as SHA-256 hashes, expire after 20 minutes and are atomically claimed once. A successful reset increments `users.token_version` in the same transaction, invalidating existing JWTs.
5. Organization-scoped endpoints use `PermissionsGuard` where a granular permission is declared. The guard checks active membership, role permissions and the organization route parameter. Owner is the organization recovery role and is allowed through the guard.
6. Services repeat organization/resource membership predicates. Examples include projects by `organization_id`, tasks through an organization-owned project, requests/workflows by organization, and approvals through their request’s organization.

## Tenant and business flow

Organizations are the tenant boundary. `organization_members` links users to an organization, role, optional department and optional manager. Organization creation creates an `Owner` role and assigns all currently registered permissions to that role in one transaction.

Projects belong directly to an organization; tasks inherit tenant scope through their project. Workflows own states and transitions. Requests reference a workflow and current state, and approvals reference requests and assigned users. Request/approval mutations create audit records and, where applicable, notifications in the same transaction as the domain mutation.

## Persistence and deployment boundary

Prisma is the only application data-access layer. PostgreSQL stores all operational data, including authentication, tenant, RBAC, work, workflow, notification and audit records. The backend `GET /health` endpoint checks process availability and executes a database probe.

The frontend is configured with the build-time `VITE_API_URL`. The backend requires `DATABASE_URL`, `JWT_SECRET` and `FRONTEND_URL`; `PORT` is optional. CORS is configured from `FRONTEND_URL`. The repository documents additive migrations separately; this architecture document does not imply that a production migration has been executed.

## Implemented versus not represented here

Implemented: browser client, REST API, JWT authentication, organization isolation, RBAC data and enforcement, projects/tasks, departments, workflows, requests/approvals, notifications, audit logs, analytics, password recovery and health checks.

Not implemented as separate infrastructure components: a background job system, message broker, object storage, server-side rendering layer, email provider abstraction beyond the configured email service, or an external observability platform. These must not be assumed from the current architecture.
