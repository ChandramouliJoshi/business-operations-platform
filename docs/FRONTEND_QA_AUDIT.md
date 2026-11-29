# Nexora Frontend QA Audit

Date: 2026-11-29  
Scope: `frontend/` source, route configuration, shared auth/theme/API code and existing build/test configuration.  
Method: read-only static audit. No browser session, deployment, backend, database, migration, commit or push was performed during this audit.

## Executive summary

Nexora has a coherent visual foundation: Geist typography, indigo/violet accents, shared Nexora branding, light/dark theme state and a consistent card-based workspace language. The main portfolio-demo risks are concentrated in navigation on small screens, light-mode authentication branding, accessibility semantics, and the lack of frontend behavior tests.

The current frontend test command covers only the centralized password-policy helper (3 tests). It does not exercise routes, forms, modals, API loading/error states, permissions, responsive navigation or theme rendering. The production bundle is approximately 1,007 KB before gzip, above Vite’s 500 KB warning threshold.

## Critical bugs

### C1 — Authenticated navigation is unavailable on mobile

`frontend/src/Dashboard.tsx` renders the sidebar with `hidden ... md:flex`. The main content only adds `md:pl-64`; there is no mobile menu button, drawer, bottom navigation or alternate links to Projects, Team, Operations, Organizations or Sign out.

Impact: a mobile user can reach the workspace overview but cannot navigate to the core authenticated modules without manually changing the URL. This is a functional defect, not just a visual improvement.

Recommended fix: add an accessible mobile navigation trigger and drawer, with focus handling, Escape-to-close, current-route indication and the same permission-aware entries as desktop navigation.

### C2 — Authentication branding is incorrect in light mode

`LoginPage`, `RegisterPage`, `ForgotPasswordPage` and `ResetPasswordPage` all pass `surface="dark"` to `Brand`, while their roots use `bg-slate-50 dark:bg-[#11121b]`. That forces the white wordmark even when the active theme is light.

Impact: the NEXORA wordmark has insufficient contrast or disappears against the light auth background. The emblem remains visible, which can make this look like a missing-logo defect.

Recommended fix: make the auth hero surface and `Brand` variant derive from the resolved theme, or use a consistently dark auth hero if that is the intended design. Verify both variants at desktop and mobile sizes.

## High-priority improvements

### H1 — Frontend route and interaction coverage is too small

The frontend test script runs only `src/lib/passwordPolicy.test.mjs` and reports 3 tests. There are no component, route, accessibility, API-mocking or browser tests for login, registration, organization creation, projects, tasks, team management, workflows, approvals, notifications, audit logs, password recovery or permission-aware controls.

Recommended fix: add a minimal component test stack for critical public flows and authenticated navigation, then add Playwright smoke coverage for the recruiter demonstration path.

### H2 — Permission-aware navigation is not implemented in the shell

`Dashboard.tsx` renders Projects, Team & access and Operations links unconditionally. The application relies on backend authorization, which is correct for security, but the frontend does not use the current organization role/permission data to hide or disable actions the user cannot perform.

Impact: users can repeatedly reach screens and buttons that will fail with authorization errors; this feels unfinished during a demonstration.

Recommended fix: expose a typed permission/role capability model from the organization response and apply it to navigation and action controls. Keep backend enforcement authoritative.

### H3 — Operations modal is not mobile-safe

`OperationsPage.tsx` uses a fixed modal container with `max-w-lg` but no `max-h`, `overflow-y-auto`, or mobile-specific viewport handling. Long request/workflow forms can extend beyond the viewport and make the submit/close controls inaccessible.

Recommended fix: use `max-h-[calc(100dvh-2rem)] overflow-y-auto`, safe-area padding and an accessible dialog implementation with focus trap and `aria-modal="true"`.

### H4 — Loading states are inconsistent across authenticated pages

Dashboard, Projects and Operations have loading paths, but Team, Notifications, Audit Logs and Organization Selection use a mixture of blank initial state, inline error and content rendering. Several screens do not show a page-level loading indicator while their first request is in flight.

Impact: slow API responses look like empty data or a frozen page.

Recommended fix: standardize `LoadingState`, `EmptyState` and `ErrorState` components and use them for initial load, refresh and mutation states.

### H5 — API state management is duplicated and not cancellable

The frontend uses manual `useEffect`/`useState`/Axios patterns throughout. `@tanstack/react-query` is installed but not used. Requests are not cancelled on unmount, and refresh/load functions are duplicated across pages.

Impact: stale responses can overwrite newer state, errors and loading behavior drift between pages, and the code is harder to demonstrate reliably under slow network conditions.

Recommended fix: either remove the unused dependency or adopt React Query for server state, invalidation, retries and cancellation. Do this incrementally around Projects/Tasks and Operations first.

## Medium-priority improvements

### M1 — Search and pagination are mostly client-side or incomplete

Team member filtering is local. Projects/tasks filtering is page-local. Audit Logs sends `limit: 50` but does not expose pagination controls. Notifications also loads a fixed page and filters locally. There is no consistent result count, pagination, or “load more” behavior.

Recommended fix: standardize query state, server-side search/filter parameters, pagination controls and empty-result messaging.

### M2 — Accessibility semantics need a pass

Observed source-level issues include:

- Team edit icon buttons do not consistently have accessible names.
- Operations add-state/add-transition icon buttons have no visible label or `aria-label`.
- Team tabs are buttons without `role="tablist"`, `role="tab"`, `aria-selected` or panel association.
- Table headers do not declare `scope="col"`.
- Operations modal is not marked as a dialog and does not provide focus management.
- Recharts output has no adjacent textual summary for users who cannot interpret the chart.

Recommended fix: add semantic labels and keyboard/focus behavior before browser QA.

### M3 — Theme coverage is uneven

Most workspace cards have dark variants, but shared components such as `PasswordStrength` are primarily styled for light surfaces. Select options, charts/tooltips, modal controls and some muted text should be checked in dark mode. Auth branding is the concrete light-mode defect described in C2.

### M4 — Authentication state is stored in sessionStorage

`AuthContext` stores the JWT in `sessionStorage`. This preserves the established architecture and clears sessions on 401, but any XSS can read the token. Deployment should enforce HTTPS, a strict CSP and dependency hygiene; a future auth-hardening increment should evaluate HttpOnly secure cookies with CSRF protection.

### M5 — Error handling is too generic for recovery and mutation UX

Several pages collapse all API errors into one message, losing useful distinctions such as forbidden, validation failure, conflict and network outage. Mutation buttons are not consistently disabled while submitting, which can allow duplicate requests.

Recommended fix: centralize safe API error mapping and expose per-form submission state.

### M6 — No visible active navigation state outside Overview

The desktop sidebar gives Overview a permanently selected background. Projects, Team and Operations do not receive an active state when their query-string view is selected because those pages replace the Dashboard render.

Recommended fix: derive active state from `useSearchParams` and share navigation between the shell and standalone views.

## Low-priority polish

### L1 — Bundle size

The production build reports a main JavaScript bundle of approximately 1,007 KB, above Vite’s 500 KB warning. Recharts, Motion and the broad application import graph are likely contributors.

Recommended fix: lazy-load authenticated modules and heavy chart/page dependencies with route-level dynamic imports. Confirm the improvement with bundle analysis.

### L2 — Component organization

`OperationsPage.tsx`, `TeamPage.tsx` and parts of `OrganizationSelectionPage.tsx` contain substantial inline component and markup definitions. This is workable for a prototype but makes visual consistency and testing harder.

Recommended fix: extract shared modal, form field, tabs, state and table primitives only when adding tests; avoid a broad rewrite.

### L3 — Unused starter assets

`frontend/src/assets/react.svg`, `vite.svg` and `hero.png` remain in the source tree. They are not part of the visible Nexora branding path and should be removed or documented after confirming no runtime references.

### L4 — Formatting density

Several page files are compressed into very long JSX lines. This does not change runtime behavior, but it raises review cost and makes accessibility defects harder to spot.

Recommended fix: format touched files consistently and split repeated sections into named components.

## Route-by-route findings

| Route / surface | Current implementation | Findings | Priority |
|---|---|---|---|
| `/` Landing | Public landing page with responsive desktop/mobile navigation and CTA buttons | Branding is integrated; mobile menu exists. Needs actual browser verification for scroll anchors, menu close behavior and contrast. | Medium |
| `/login` | Public auth form, password visibility toggle, forgot-password link | Light-mode wordmark defect; no frontend route test; API error behavior is generic but not centrally mapped. | High |
| `/register` | Public registration with centralized password strength UI and confirmation | Same light-mode wordmark defect; no route/component test; password strength component should be checked in dark mode. | High |
| `/forgot-password` | Public email form with generic confirmation | No provider-status UI by design; no route test; light-mode wordmark defect; loading and error behavior need browser verification. | High |
| `/reset-password` | Token query-param flow, password strength, confirmation and success state | Light-mode wordmark defect; invalid/missing-token states need browser verification; no route/component test. | High |
| `/organizations` | Protected organization list, creation form, account menu and workspace selection | Large surface with mixed loading/mutation states. Account dropdown and creation validation need keyboard/mobile QA. | Medium |
| `/workspace/:organizationId` | Dashboard analytics, metrics, chart, project summary and desktop sidebar | Mobile navigation is functionally missing. Overview active state is hard-coded. Chart needs accessible summary. | Critical/Medium |
| `?view=projects` | Projects/tasks API-backed workspace rendered through Dashboard | Needs browser verification of modal scroll, delete confirmation, task editing, filters and empty/error states. No visible shared shell navigation on mobile. | High |
| `?view=team` | Members, roles and departments management | Local search only; inconsistent icon-button labels; no explicit loading state; role/dept mutation errors are generic. | High/Medium |
| `?view=operations` | Workflows, requests and approvals with modal forms and detail views | Modal lacks dialog/focus/viewport handling; add icon buttons lack accessible names; actions need disabled/submitting states. | High |
| `?view=audit` | Searchable organization audit log with fixed limit 50 | No pagination; search runs on Enter only; no accessible live loading/result count. | Medium |
| `/notifications` | Notification list, unread filter, mark-read and mark-all | Fixed page size; no pagination; action failures are generic; button-row keyboard behavior should be checked. | Medium |

## Visual consistency assessment

Strengths:

- Shared `Brand` component and favicon assets establish consistent identity.
- The indigo/violet accent language, rounded cards and Geist typography are consistent across the main surfaces.
- Most pages provide paired light/dark background and border classes.
- Appearance switching is centralized through `ThemeContext` and persisted in local storage.

Risks:

- Auth pages force a dark logo surface selection while allowing a light page surface.
- Authenticated workspace uses a permanently dark sidebar while content follows the active theme; this is intentional stylistically but should be checked for contrast and mobile replacement.
- Standalone pages duplicate shell/header patterns, increasing drift risk.
- Status colors and button variants are hand-authored in each page rather than shared tokens/components.

## Functional and engineering assessment

- API integration is real and organization-scoped; no frontend mock data was found in the reviewed route surfaces.
- Axios globally attaches the session token and clears it on 401, but all server-state lifecycle logic is hand-rolled.
- TypeScript is used throughout, but several API response types are local and duplicated.
- `any` appears in auth/backend-facing boundaries such as `getMe(@Req() req: any)` on the backend; frontend route types are generally explicit.
- There is no frontend test infrastructure for rendering or interaction behavior.
- Production build passes in the existing repository baseline, but the bundle-size warning is material for a polished portfolio presentation.

## Recommended implementation sequence

1. Fix mobile authenticated navigation and add keyboard/focus behavior.
2. Fix theme-aware auth branding and verify all four auth routes in both themes.
3. Add shared loading, error, empty, modal and form-submission primitives.
4. Repair accessibility semantics: dialog focus, tabs, icon labels, table scopes and chart summaries.
5. Add frontend component tests for auth, organization selection, Projects/Tasks, Team and Operations.
6. Perform browser smoke testing at desktop, tablet and mobile widths, including console/network inspection.
7. Add route-level lazy loading and measure bundle reduction.
8. Standardize server-state handling with React Query or remove the unused dependency and improve the existing Axios hooks.
9. Run a final visual polish pass on spacing, active navigation, error copy and dark-theme contrast.

## Verification boundary

This document is a source-level audit. Browser QA was not performed for this audit, so no claims are made about rendered layout, browser console state, network behavior, keyboard navigation or responsive behavior in an actual browser. Backend, database and migration behavior were outside the requested scope and were not changed.
