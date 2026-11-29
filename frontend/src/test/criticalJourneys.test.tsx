import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import OperationsPage from '../pages/OperationsPage';
import TeamPage from '../pages/TeamPage';
import Dashboard from '../Dashboard';
import Brand from '../components/Brand';
import { ThemeProvider } from '../context/ThemeContext';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { userId: 'user-1', email: 'user@example.com' }, isAuthenticated: true, loading: false, login: mocks.login, register: mocks.register, logout: mocks.logout }),
}));

vi.mock('../lib/api', () => ({
  default: { get: mocks.apiGet, post: mocks.apiPost, patch: mocks.apiPatch, delete: mocks.apiDelete },
}));

function renderPublic(ui: React.ReactNode, route = '/') {
  return render(<ThemeProvider><MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter></ThemeProvider>);
}

function renderWorkspace(ui: React.ReactNode, route = '/workspace/org-1') {
  return render(<ThemeProvider><MemoryRouter initialEntries={[route]}><Routes><Route path="/workspace/:organizationId" element={ui} /></Routes></MemoryRouter></ThemeProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  mocks.apiGet.mockResolvedValue({ data: [] });
  mocks.apiPost.mockResolvedValue({ data: {} });
  mocks.apiPatch.mockResolvedValue({ data: {} });
  mocks.apiDelete.mockResolvedValue({ data: {} });
});

describe('authentication journeys', () => {
  it('toggles login password visibility and preserves the forgot-password link', async () => {
    const user = userEvent.setup();
    renderPublic(<LoginPage />, '/login');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  });

  it('blocks registration when password policy or confirmation validation fails', async () => {
    renderPublic(<RegisterPage />, '/register');
    fireEvent.change(screen.getByPlaceholderText('Your full name'), { target: { value: 'Demo User' } });
    fireEvent.change(screen.getByPlaceholderText('you@company.com'), { target: { value: 'demo@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), { target: { value: 'Password123' } });
    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/special character/i);
    expect(mocks.register).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), { target: { value: 'StrongPassword@123' } });
    fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), { target: { value: 'DifferentPassword@123' } });
    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i);
  });

  it('shows a generic forgot-password success state after submission', async () => {
    renderPublic(<ForgotPasswordPage />, '/forgot-password');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'unknown@example.com' } });
    fireEvent.submit(screen.getByRole('button', { name: /send reset link/i }).closest('form')!);
    expect(mocks.apiPost).toHaveBeenCalledWith('/auth/forgot-password', { email: 'unknown@example.com' });
    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument();
    expect(screen.getByText(/If an account exists for that email/i)).toBeInTheDocument();
  });

  it('handles a reset page without a token safely', () => {
    renderPublic(<ResetPasswordPage />, '/reset-password');
    expect(screen.getByRole('alert')).toHaveTextContent(/missing its token/i);
    expect(screen.getByRole('button', { name: /update password/i })).toBeDisabled();
  });

  it.each([
    ['light', 'nexora-wordmark-light.png'],
    ['dark', 'nexora-wordmark.png'],
  ])('uses the %s authentication wordmark variant', async (theme, asset) => {
    localStorage.setItem('nexora_appearance', theme);
    renderPublic(<Brand surface="theme" />);
    await waitFor(() => expect(screen.getByAltText('Nexora | Business OS')).toHaveAttribute('src', expect.stringContaining(asset)));
  });
});

describe('authenticated navigation and dashboard', () => {
  beforeEach(() => {
    mocks.apiGet.mockImplementation((path: string) => {
      if (path === '/organizations') return Promise.resolve({ data: [{ id: 'org-1', name: 'Demo Org', role: { name: 'Owner' } }] });
      if (path.includes('/projects')) return Promise.resolve({ data: [] });
      if (path.includes('/analytics')) return Promise.resolve({ data: { projects: { total: 0, active: 0, completed: 0 }, tasks: { total: 2, completed: 1, pending: 1, overdue: 0, byStatus: [{ status: 'todo', count: 1 }, { status: 'done', count: 1 }], byPriority: [] }, requests: { pending: 0 }, approvals: { pending: 0 }, activity: [] } });
      return Promise.resolve({ data: [] });
    });
  });

  it('renders loading, dashboard data, empty projects and an accessible chart summary', async () => {
    renderWorkspace(<Dashboard />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading workspace/i);
    expect(await screen.findByText('Demo Org')).toBeInTheDocument();
    expect(screen.getByText(/Task counts by status: todo: 1, done: 1/i)).toBeInTheDocument();
    expect(screen.getByText(/No projects yet/i)).toBeInTheDocument();
  });

  it('opens, closes and signs out from mobile navigation', async () => {
    const user = userEvent.setup();
    renderWorkspace(<Dashboard />);
    await screen.findByText('Demo Org');
    const menu = screen.getByRole('button', { name: 'Open workspace navigation' });
    await user.click(menu);
    expect(screen.getByRole('dialog', { name: 'Workspace navigation' })).toBeInTheDocument();
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Workspace navigation' })).not.toBeInTheDocument();
    await user.click(menu);
    await user.click(within(screen.getByRole('dialog', { name: 'Workspace navigation' })).getByRole('button', { name: 'Sign out' }));
    expect(mocks.logout).toHaveBeenCalledTimes(1);
  });
});

describe('Operations and Team accessibility', () => {
  it('opens the request modal, moves focus into it and closes on Escape', async () => {
    const user = userEvent.setup();
    renderWorkspace(<OperationsPage />, '/workspace/org-1?view=operations');
    const trigger = await screen.findByRole('button', { name: 'Submit request' });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Submit request' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Submit request' })).toContainElement(document.activeElement as HTMLElement);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Submit request' })).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('exposes Team tabs, panels, table headers and labelled controls', async () => {
    mocks.apiGet.mockResolvedValue({ data: [] });
    renderWorkspace(<TeamPage />, '/workspace/org-1?view=team');
    expect(await screen.findByRole('tablist', { name: 'Team management sections' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    const departmentsTab = screen.getByRole('tab', { name: 'Departments' });
    expect(departmentsTab).toHaveAttribute('aria-selected', 'false');
    fireEvent.click(departmentsTab);
    expect(departmentsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'team-panel-departments');
    fireEvent.click(screen.getByRole('tab', { name: 'Members' }));
    expect(screen.getByRole('columnheader', { name: 'Member' })).toHaveAttribute('scope', 'col');
    expect(screen.getByRole('textbox', { name: 'Search members' })).toBeInTheDocument();
  });
});
