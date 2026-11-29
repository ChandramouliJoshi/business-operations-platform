# Nexora Browser Smoke Testing

## Scope

Browser smoke testing is kept separate from the Vitest/jsdom component suite. The current repository does not add a second browser-test runner or connect browser tests to a database. Use Playwright CLI against the local Vite server and keep authenticated API calls mocked or pointed only at the isolated local E2E environment.

## Safe local setup

Start the frontend from `frontend/`:

```powershell
npm run dev -- --host 127.0.0.1
```

Open the application at `http://localhost:5173` in a Chromium browser. Do not enter production credentials, Supabase credentials or real reset tokens.

For a separate Playwright CLI session, use the bundled wrapper where shell support is available:

```bash
export CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
export PWCLI="$CODEX_HOME/skills/playwright/scripts/playwright_cli.sh"
"$PWCLI" open http://127.0.0.1:5173 --headed
```

The CLI can inspect the page with `snapshot`, change viewports with `resize 1440 900`, `resize 768 1024` and `resize 390 844`, and capture diagnostics with `console` and `network`. Store screenshots and traces under `output/playwright/` when investigating a defect.

## Smoke matrix

| Area | Route/action | Expected result |
| --- | --- | --- |
| Landing | `/` | Complete Nexora branding, navigation, hero content and appearance control render. |
| Login | `/login` | Login form, password visibility control, Forgot password link and logo render. |
| Registration | `/register` | Password-strength requirements, confirmation field, branding and Forgot password link render. |
| Forgot password | `/forgot-password` | Email form renders and the generic recovery state is used after a safe mocked submission. |
| Reset password | `/reset-password` | Missing-token alert renders and submission remains disabled. |
| Protected route | `/workspace/test-org` without a session | Redirects to `/login`; no protected data is exposed. |
| Organisation selection | `/organizations` with an isolated authenticated session | Organisation list and selection render; switching stays within the tenant. |
| Dashboard | `/workspace/:organizationId` with mocked API responses | Workspace summary, project/task metrics, loading, empty and error states render. |
| Projects/tasks | Workspace `view=projects` | Project and task navigation and CRUD states render without cross-tenant data. |
| Team | Workspace `view=team` | Members/departments tabs, role controls and responsive table render. |
| Operations | Workspace `view=operations` | Request modal opens, traps focus, scrolls long content, closes on Escape and restores focus. |
| Notifications/audit | `/notifications` and workspace `view=audit` | Permission-aware data, empty/error states and appearance control render. |
| Sign out | Authenticated workspace | Sign out clears the session and returns to the public/authentication surface. |

Run the matrix at 1440×900, 768×1024 and 390×844. At each size check for horizontal overflow, readable forms, visible focus, usable modal controls, drawer behavior, logo proportions and light/dark appearance.

## Browser run completed on 2026-11-29

Executed in the user’s existing Chrome browser against the local Vite server:

- Landing page loaded and displayed the complete Nexora logo and hero content.
- Landing-page Log in navigation reached `/login`.
- Login page displayed the complete wordmark, password visibility control and Forgot password link.
- Forgot password navigation reached `/forgot-password` and displayed the email form and generic recovery copy.
- `/reset-password` without a token displayed the missing-token alert and disabled Update password control.
- Registration displayed the complete wordmark, password-strength checklist, confirmation field and Forgot password link.
- Appearance menu opened and switching to Light selected `/brand/nexora-wordmark-light.png` immediately.
- Direct access to `/workspace/test-org` without a session redirected to `/login`.
- No visual defect or horizontal overflow was recorded in the observed desktop browser state.

The following were not marked passed because this run did not use an authenticated mocked session or the isolated E2E backend:

- Organisation selection and switching.
- Dashboard data rendering.
- Projects/tasks CRUD.
- Team/department management.
- Operations request submission.
- Notifications and audit data.
- Sign out from an authenticated browser session.
- Tablet and mobile viewport execution.

## Diagnostics and limitations

The connected Chrome session reported one Vite development diagnostic:

```text
[vite] failed to connect to websocket ... WebSocket (failing)
```

HTTP page rendering and navigation continued to work. This is a development-server HMR connectivity issue, not evidence of a production bundle failure. Re-run browser smoke tests with the browser and Vite server in the same network namespace when validating HMR.

No production credentials, Supabase database, migrations, resets or database cleanup were used. Component tests remain the source of mocked authenticated-flow coverage; browser-level authenticated coverage requires either a safe route-mocking harness or an isolated local E2E environment.

## Follow-up run: authenticated and responsive QA

On 2026-11-29, the isolated database target was re-verified without exposing credentials:

```text
localhost:5432/nexora_e2e_test
```

The backend was started separately on port 3001 with `backend/.env.test.local`, and the frontend was started separately on port 5174 with `VITE_API_URL=http://localhost:3001`. The backend booted successfully and exposed its routes. The existing port-3000 process was not used because its database environment could not be attributed safely to the isolated test database.

The browser bridge could not connect to the isolated frontend from the desktop Chrome session: both `http://localhost:5174/` and the container network address timed out or were blocked by the browser client. The same environment also could not obtain a local Playwright CLI package because the package download did not complete. Therefore the following remain **not executed**, not passed:

- Login against the isolated backend and organisation selection.
- Authenticated dashboard, projects/tasks, team/departments, operations, notifications and audit workflows.
- Sign out and authenticated protected-route redirection.
- 1440×900, 768×1024 and 390×844 browser viewport runs.
- Browser-level organisation-isolation checks.

No application defect was inferred from this infrastructure block. The isolated backend process was stopped after the attempt; no migration, reset, cleanup or production/Supabase access was performed.
