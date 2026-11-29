import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const frontendDir = resolve(scriptDir, '..');
const projectDir = resolve(frontendDir, '..');
const outputDir = resolve(projectDir, 'docs', 'screenshots');
const port = 4173;
const baseUrl = `http://127.0.0.1:${port}`;

mkdirSync(outputDir, { recursive: true });

const demoOrganization = { id: 'demo-org', name: 'Nexora Demo Workspace', role: { id: 'owner-role', name: 'Owner', description: 'Full access' } };
const demoProjects = [
  { id: 'project-1', name: 'Website Relaunch', description: 'Refresh the public product experience.', status: 'active', manager_id: 'member-1', start_date: '2026-10-01', deadline: '2026-12-15', created_at: '2026-10-01T09:00:00Z' },
  { id: 'project-2', name: 'Q4 Operations Plan', description: 'Coordinate the next quarter operating plan.', status: 'planned', manager_id: 'member-2', start_date: '2026-11-10', deadline: '2027-01-15', created_at: '2026-11-10T09:00:00Z' },
];
const demoMembers = [
  { id: 'member-1', user_id: 'user-demo', status: 'active', users: { id: 'user-demo', name: 'Alex Morgan', email: 'alex@example.test' }, roles: { id: 'owner-role', name: 'Owner' }, departments: { id: 'dept-1', name: 'Operations' } },
  { id: 'member-2', user_id: 'user-2', status: 'active', users: { id: 'user-2', name: 'Jamie Lee', email: 'jamie@example.test' }, roles: { id: 'manager-role', name: 'Manager' }, departments: { id: 'dept-2', name: 'Engineering' } },
];
const demoWorkflow = {
  id: 'workflow-1', name: 'Purchase Requests', description: 'Route equipment and supplier requests for review.', entity_type: 'request', is_active: true,
  workflow_states: [
    { id: 'state-1', name: 'Submitted', position: 1, is_initial: true, is_final: false },
    { id: 'state-2', name: 'Approved', position: 2, is_initial: false, is_final: true },
    { id: 'state-3', name: 'Rejected', position: 3, is_initial: false, is_final: true },
  ],
  workflow_transitions: [
    { id: 'transition-1', from_state_id: 'state-1', to_state_id: 'state-2', name: 'Approve' },
    { id: 'transition-2', from_state_id: 'state-1', to_state_id: 'state-3', name: 'Reject' },
  ],
};

function json(data, status = 200) {
  return { status, contentType: 'application/json', body: JSON.stringify(data) };
}

async function mockApi(page) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api/, '');

    if (path === '/auth/me') return route.fulfill(json({ userId: 'user-demo', email: 'alex@example.test' }));
    if (path === '/organizations') return route.fulfill(json([demoOrganization]));
    if (path === '/organizations/demo-org/projects') return route.fulfill(json(demoProjects));
    if (path === '/organizations/demo-org/projects/project-1') return route.fulfill(json({ ...demoProjects[0], tasks: [
      { id: 'task-1', title: 'Prepare launch brief', description: 'Finalize the briefing document.', assigned_to: 'member-2', status: 'done', priority: 'high', deadline: '2026-11-30T17:00:00Z' },
      { id: 'task-2', title: 'Review landing page copy', description: 'Complete final content review.', assigned_to: 'member-1', status: 'todo', priority: 'medium', deadline: '2026-12-05T17:00:00Z' },
    ] }));
    if (path === '/organizations/demo-org/members') return route.fulfill(json(demoMembers));
    if (path === '/organizations/demo-org/roles') return route.fulfill(json([{ id: 'owner-role', name: 'Owner' }, { id: 'manager-role', name: 'Manager' }, { id: 'employee-role', name: 'Employee' }]));
    if (path === '/organizations/demo-org/departments') return route.fulfill(json([{ id: 'dept-1', name: 'Operations', description: 'Business operations and approvals.' }, { id: 'dept-2', name: 'Engineering', description: 'Product and platform delivery.' }]));
    if (path === '/organizations/demo-org/analytics') return route.fulfill(json({ projects: { total: 2, active: 1, completed: 0 }, tasks: { total: 12, completed: 7, pending: 5, overdue: 1, byStatus: [{ status: 'todo', count: 5 }, { status: 'in progress', count: 4 }, { status: 'done', count: 3 }], byPriority: [{ priority: 'high', count: 3 }, { priority: 'medium', count: 6 }, { priority: 'low', count: 3 }] }, requests: { pending: 3 }, approvals: { pending: 2 }, activity: [] }));
    if (path === '/organizations/demo-org/workflows') return route.fulfill(json([{ id: demoWorkflow.id, name: demoWorkflow.name, description: demoWorkflow.description, entity_type: demoWorkflow.entity_type, is_active: true }]));
    if (path === '/organizations/demo-org/workflows/workflow-1') return route.fulfill(json(demoWorkflow));
    if (path === '/organizations/demo-org/requests') return route.fulfill(json([{ id: 'request-1', title: 'New equipment purchase', workflows: { id: 'workflow-1', name: 'Purchase Requests', entity_type: 'request' }, workflow_states: { id: 'state-1', name: 'Submitted' }, users: { id: 'user-demo', name: 'Alex Morgan' } }]));
    if (path === '/organizations/demo-org/requests/request-1') return route.fulfill(json({ id: 'request-1', title: 'New equipment purchase', description: 'Two monitors for the operations team.', workflow_states: { id: 'state-1', name: 'Submitted' }, history: [] }));
    if (path === '/organizations/demo-org/approvals') return route.fulfill(json([{ id: 'approval-1', status: 'pending', users: { id: 'user-2', name: 'Jamie Lee' }, requests: { id: 'request-1', title: 'New equipment purchase', workflow_id: 'workflow-1', current_state_id: 'state-1' } }]));
    if (path === '/organizations/demo-org/audit-logs') return route.fulfill(json({ items: [{ id: 'audit-1', action: 'request.created', entity_type: 'request', entity_id: 'request-1', created_at: '2026-11-29T09:30:00Z', users: { name: 'Alex Morgan' }, metadata: { title: 'New equipment purchase' } }] }));
    if (path === '/notifications') return route.fulfill(json({ items: [{ id: 'notification-1', type: 'approval.required', title: 'Approval required', message: 'Review the new equipment purchase request.', is_read: false, created_at: '2026-11-29T09:45:00Z' }], unread: 1, total: 1 }));

    if (route.request().method() === 'GET') return route.fulfill(json([]));
    return route.fulfill(json({}));
  });
}

function startVite() {
  const command = process.platform === 'win32' ? (process.env.ComSpec ?? 'cmd.exe') : 'npm';
  const args = process.platform === 'win32'
    ? ['/d', '/s', '/c', `npm run dev -- --host 127.0.0.1 --port ${port}`]
    : ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(port)];
  return spawn(command, args, {
    cwd: frontendDir,
    env: { ...process.env, VITE_API_URL: `${baseUrl}/api` },
    stdio: 'ignore',
    windowsHide: true,
  });
}

async function waitForVite() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // Vite is still starting.
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  throw new Error(`Vite did not become available at ${baseUrl}`);
}

async function createPage(browser, { mobile = false, theme = 'dark', authenticated = false } = {}) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ theme: selectedTheme, authenticated: isAuthenticated }) => {
    localStorage.setItem('nexora_appearance', selectedTheme);
    if (isAuthenticated) sessionStorage.setItem('nexora_access_token', 'screenshot-demo-token');
  }, { theme, authenticated });
  const page = await context.newPage();
  await mockApi(page);
  await page.addStyleTag({ content: '.vite-error-overlay,[data-vite-dev-id]{display:none!important}' });
  return { context, page };
}

async function settle(page, text) {
  if (text) await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 10000 });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(350);
}

async function capture(browser, name, path, options = {}) {
  const { context, page } = await createPage(browser, options);
  try {
    await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle' });
    await settle(page, options.waitFor);
    await page.screenshot({ path: resolve(outputDir, name), animations: 'disabled' });
    console.log(`captured ${name}`);
  } finally {
    await context.close();
  }
}

async function main() {
  const vite = startVite();
  await waitForVite();
  const browser = await chromium.launch({ headless: true });
  try {
    await capture(browser, 'login.png', '/login', { theme: 'light', waitFor: 'Sign in to Nexora' });
    await capture(browser, 'register.png', '/register', { theme: 'light', waitFor: 'Create your account' });
    await capture(browser, 'dashboard-dark.png', '/workspace/demo-org', { theme: 'dark', authenticated: true, waitFor: 'Good to see you.' });
    await capture(browser, 'dashboard-light.png', '/workspace/demo-org', { theme: 'light', authenticated: true, waitFor: 'Good to see you.' });
    await capture(browser, 'projects.png', '/workspace/demo-org?view=projects', { theme: 'dark', authenticated: true, waitFor: 'Website Relaunch' });
    await capture(browser, 'team.png', '/workspace/demo-org?view=team', { theme: 'dark', authenticated: true, waitFor: 'Team & Access' });
    await capture(browser, 'operations.png', '/workspace/demo-org?view=operations', { theme: 'dark', authenticated: true, waitFor: 'Operations' });
    await capture(browser, 'notifications.png', '/notifications', { theme: 'dark', authenticated: true, waitFor: 'Notifications' });
    await capture(browser, 'audit.png', '/workspace/demo-org?view=audit', { theme: 'dark', authenticated: true, waitFor: 'Activity log' });

    const mobile = await createPage(browser, { mobile: true, theme: 'dark', authenticated: true });
    try {
      await mobile.page.goto(`${baseUrl}/workspace/demo-org`, { waitUntil: 'networkidle' });
      await settle(mobile.page, 'Good to see you.');
      await mobile.page.getByRole('button', { name: 'Open workspace navigation' }).click();
      await mobile.page.getByRole('dialog', { name: 'Workspace navigation' }).waitFor({ state: 'visible' });
      await mobile.page.screenshot({ path: resolve(outputDir, 'mobile-navigation.png'), animations: 'disabled' });
      console.log('captured mobile-navigation.png');
    } finally {
      await mobile.context.close();
    }

    const modal = await createPage(browser, { mobile: true, theme: 'dark', authenticated: true });
    try {
      await modal.page.goto(`${baseUrl}/workspace/demo-org?view=operations`, { waitUntil: 'networkidle' });
      await settle(modal.page, 'Operations');
      await modal.page.getByRole('button', { name: 'Submit request' }).click();
      await modal.page.getByRole('dialog', { name: 'Submit request' }).waitFor({ state: 'visible' });
      await modal.page.getByRole('dialog', { name: 'Submit request' }).screenshot({ path: resolve(outputDir, 'operations-modal.png'), animations: 'disabled' });
      console.log('captured operations-modal.png');
    } finally {
      await modal.context.close();
    }
  } finally {
    await browser.close();
    vite.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
