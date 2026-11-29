# Nexora Business OS

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)

Nexora is a multi-tenant Business Operations platform for organizing projects, tasks, teams, departments, workflows and internal approvals in one workspace.

It is built as a two-package TypeScript application: a React/Vite browser client and a NestJS REST API backed by PostgreSQL through Prisma.

## Why Nexora?

Business work is often scattered across project trackers, chat, spreadsheets and approval threads. Nexora brings the operational context together so teams can:

- See what work is active.
- Assign clear ownership to projects and tasks.
- Organize people by organization, role and department.
- Route internal requests through configurable workflows.
- Preserve an auditable history of important actions.

## Implemented product capabilities

- Authentication with registration, login, protected routes and session expiration handling.
- Secure password recovery with hashed, expiring, single-use reset tokens and generic forgot-password responses.
- Multi-tenant organizations with organization-scoped memberships and owner protection.
- Role-based access control with organization roles, permissions and backend permission enforcement.
- Projects with owners, managers, statuses, dates, search/filtering and CRUD operations.
- Tasks with project relationships, assignment, priority, status, due dates, overdue indicators and editing.
- Team management with member details, role changes and member removal.
- Department management with member assignment and organization isolation.
- Configurable workflows with ordered states, transitions, activation controls and optional role-restricted transitions.
- Requests and approvals with state transitions, approval decisions and concurrency safeguards.
- User-owned notifications with unread counts and read-state actions.
- Organization-scoped audit logs with searchable activity history.
- Dashboard analytics for projects, tasks, requests, approvals, activity and task distribution.
- Light/dark appearance switching, responsive workspace navigation and Nexora branding.
- Health endpoint with a database connectivity check.

## Technology stack

### Frontend

- React 19 and TypeScript.
- Vite 8.
- React Router 7.
- Tailwind CSS 4.
- Axios for REST API communication.
- Recharts for dashboard visualization.
- Motion for selected interface transitions.
- Vitest, jsdom and React Testing Library for component and interaction tests.

### Backend and data

- NestJS 12 REST API.
- Prisma 7 ORM and generated PostgreSQL client.
- PostgreSQL.
- JWT authentication with Passport.
- bcrypt password hashing with cost 12.
- class-validator and Nest `ValidationPipe` for DTO validation.
- Optional Resend-based password-reset email delivery.

## Architecture overview

```mermaid
flowchart LR
    Browser[Browser] --> React[React + Vite frontend]
    React --> Axios[Axios client\nJWT from sessionStorage]
    Axios --> API[NestJS REST API]
    API --> Auth[JWT authentication\nValidation + RBAC]
    API --> Modules[Organizations\nProjects / Tasks\nWorkflows / Requests / Approvals\nNotifications / Audit / Analytics]
    Auth --> Prisma[Prisma ORM]
    Modules --> Prisma
    Prisma --> DB[(PostgreSQL)]
```

The frontend owns routing, presentation, form state and API calls. The backend owns authentication, tenant checks, permissions, business rules and persistence. Backend authorization remains authoritative; frontend visibility is only a usability layer.

See the detailed [system architecture](docs/SYSTEM_ARCHITECTURE.md).

## Database design

The Prisma schema models users, organizations, memberships, roles, permissions, departments, projects, tasks, workflows, workflow states, transitions, requests, approvals, notifications, audit logs and password-reset tokens.

Important tenancy relationships include:

- Organizations own memberships, roles, departments, projects, workflows, requests and audit logs.
- Tasks inherit organization scope through their project.
- Approvals inherit organization scope through their request.
- `role_permissions` provides the role/permission many-to-many relationship.
- `users.token_version` invalidates existing JWTs after a successful password reset.
- `password_reset_tokens` stores only a SHA-256 token hash.

See the complete [database ER diagram](docs/DATABASE_ER_DIAGRAM.md).

## Security implementation

- Passwords are validated against the five-part policy: length, uppercase, lowercase, number and special character.
- Password hashes use bcrypt cost 12; plaintext passwords and reset tokens are not logged or persisted.
- JWTs expire after one hour and include the user token version.
- Reset tokens are cryptographically random, hashed at rest, valid for 20 minutes and atomically consumed once.
- Password reset increments the user token version in the same transaction as the password update.
- Forgot-password responses do not reveal whether an account exists.
- Forgot-password requests use independent IP and normalized-email rate limits.
- Organization-scoped controllers and services validate active membership and resource ownership.
- Role and department assignments are checked against the same organization.
- The last active organization owner cannot be removed or demoted.
- Production password-reset delivery requires an email provider; test-only token handoff is restricted to isolated test mode.

## Testing and verification

The repository records the following verification results:

- Backend unit-test baseline: 43/43 passed across 33 files.
- Expanded password-recovery increment: 47/47 backend unit tests across 34 files.
- Backend E2E baseline: 28/28 passed across five suites against the isolated local PostgreSQL test database.
- Backend production build: passed.
- Frontend production build: passed.
- Prisma schema validation: passed.
- Frontend component/interaction tests: 10/10 passed.
- Frontend password-policy tests: 3/3 passed.
- `git diff --check`: passed in the recorded verification runs.

Browser QA is not presented as complete. Public-route checks were performed in a browser, while authenticated browser journeys, full responsive viewport coverage and production-hosting smoke tests remain environment-dependent; see [browser smoke testing](docs/BROWSER_SMOKE_TESTING.md).

## Installation

Requirements:

- Node.js and npm.
- A PostgreSQL database for local development.

Clone the repository and install each package independently:

```bash
git clone <repository-url>
cd business-operations-platform

cd backend
npm ci

cd ../frontend
npm ci
```

The repository does not include a root package manager workspace. Backend and frontend commands are run from their respective directories.

## Environment configuration

Create local environment files that are ignored by Git. Use placeholders only; never commit credentials.

### Backend

Create `backend/.env`:

```dotenv
DATABASE_URL=postgresql://<username>:<password>@<host>:5432/<database>
JWT_SECRET=<long-random-secret>
FRONTEND_URL=http://localhost:5173
PORT=3000

# Required for production password-reset email delivery:
RESEND_API_KEY=<provider-secret>
RESEND_FROM_EMAIL=<verified-sender-address>
PASSWORD_RESET_URL=http://localhost:5173/reset-password
```

`RESEND_*` values are only required when email delivery is enabled. Do not use production or Supabase credentials for local or E2E work.

### Frontend

Create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:3000
```

Only `VITE_*` values are exposed to the browser bundle. Never place backend secrets in frontend environment files.

### Isolated E2E testing

Use a separate PostgreSQL database through `backend/.env.test.local` or `NEXORA_E2E_DATABASE_URL`. The configured test target must be isolated from development, staging, production and Supabase. Follow the safety procedure in [DATABASE_MIGRATIONS.md](docs/DATABASE_MIGRATIONS.md).

## Local development

Start the backend:

```bash
cd backend
npm run start:dev
```

Start the frontend in a second terminal:

```bash
cd frontend
npm run dev
```

The default local origins are `http://localhost:3000` for the API and `http://localhost:5173` for the Vite client. The backend exposes `GET /health` for application/database health checking.

### Useful commands

```bash
# frontend
cd frontend
npm run test
npm run build

# backend
cd backend
npm run test
npm run test:e2e
npm run build
npx prisma validate
```

Run E2E database setup only through the existing safety-checked isolated test procedure. Do not reset a shared database or execute production migrations from a development shell.

## Project structure

```text
business-operations-platform/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── auth/
│   │   ├── organizations/
│   │   │   ├── departments/
│   │   │   ├── members/
│   │   │   ├── permissions/
│   │   │   └── roles/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── workflows/
│   │   ├── workflow-states/
│   │   ├── workflow-transitions/
│   │   ├── requests/
│   │   ├── approvals/
│   │   ├── notifications/
│   │   ├── audit-logs/
│   │   └── analytics/
│   └── test/
├── frontend/
│   ├── public/brand/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── lib/
│       ├── pages/
│       ├── test/
│       ├── App.tsx
│       ├── Dashboard.tsx
│       └── main.tsx
└── docs/
```

## Documentation

- [System architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database ER diagram](docs/DATABASE_ER_DIAGRAM.md)
- [Project audit](docs/PROJECT_AUDIT.md)
- [Frontend QA audit](docs/FRONTEND_QA_AUDIT.md)
- [Browser smoke testing](docs/BROWSER_SMOKE_TESTING.md)
- [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Database migrations](docs/DATABASE_MIGRATIONS.md)

## Known limitations and future improvements

The following are explicitly not represented as completed production capabilities:

- Browser-level authenticated QA and production-hosting smoke tests still require a browser that can reach the isolated or deployed environment.
- A verified historical Prisma migration baseline for an existing production database remains a deployment prerequisite.
- The frontend still uses hand-rolled Axios server-state handling in several pages; incremental React Query adoption or removal of the unused dependency is a future decision.
- Permission-aware frontend navigation can be refined once a typed capability response is exposed; backend authorization remains authoritative today.
- Search and pagination are not yet standardized across every data-heavy surface.
- The frontend production build still has a large deferred Recharts chunk; route-level splitting reduces initial cost but does not remove the visualization dependency.
- Production deployment, secret management, email-provider configuration and HTTPS/CSP hardening remain deployment-owner responsibilities.

## Screenshots

The following screenshots were generated from the running Nexora frontend at 1440×1000, with the mobile-specific artifacts captured at 390×844. Authenticated screens use deterministic mocked API responses and contain no real credentials or organization data.

| Screen | Preview |
| --- | --- |
| Login | ![Nexora login](docs/screenshots/login.png) |
| Registration | ![Nexora registration](docs/screenshots/register.png) |
| Dashboard — dark | ![Nexora dashboard dark](docs/screenshots/dashboard-dark.png) |
| Dashboard — light | ![Nexora dashboard light](docs/screenshots/dashboard-light.png) |
| Projects and tasks | ![Nexora projects](docs/screenshots/projects.png) |
| Team and departments | ![Nexora team](docs/screenshots/team.png) |
| Operations and approvals | ![Nexora operations](docs/screenshots/operations.png) |
| Notifications | ![Nexora notifications](docs/screenshots/notifications.png) |
| Audit logs | ![Nexora audit logs](docs/screenshots/audit.png) |
| Mobile navigation | ![Nexora mobile navigation](docs/screenshots/mobile-navigation.png) |
| Operations modal | ![Nexora operations modal](docs/screenshots/operations-modal.png) |

Regenerate the screenshots with:

```bash
cd frontend
npm run screenshots
```

The script starts a local Vite server, mocks only frontend API responses, captures the configured scenarios with Chromium, and writes images to `docs/screenshots/`. It does not connect to a backend or database.

