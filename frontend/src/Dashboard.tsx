import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { Activity, ArrowLeft, FolderKanban, LogOut, Menu, Plus, RefreshCw, Users, X } from 'lucide-react';
import api from './lib/api';
import AppearanceSwitcher from './components/AppearanceSwitcher';
import Brand from './components/Brand';
import { useAuth } from './context/AuthContext';
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const OperationsPage = lazy(() => import('./pages/OperationsPage'));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage'));

const TaskDistributionChart = lazy(() => import('./components/TaskDistributionChart'));

type Organization = { id: string; name: string; role?: { name: string } };
type Project = { id: string; name: string; description?: string | null; status: string; deadline?: string | null; created_at: string };
type Analytics = { projects: { total: number; active: number; completed: number }; tasks: { total: number; completed: number; pending: number; overdue: number; byStatus: { status: string; count: number }[]; byPriority: { priority: string; count: number }[] }; requests: { pending: number }; approvals: { pending: number }; activity: { id: string; action: string; entity_type: string; created_at: string; users?: { name: string } | null }[] };
type WorkspaceNavigationItem = { key: string; label: string; icon: typeof Activity; to: string };

export default function Dashboard() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  const loadWorkspace = async () => {
    if (!organizationId) return;
    setLoading(true); setError('');
    try {
      const [organizationsResponse, projectsResponse] = await Promise.all([
        api.get<Organization[]>('/organizations'),
        api.get<Project[]>(`/organizations/${organizationId}/projects`),
      ]);
      const current = organizationsResponse.data.find((item) => item.id === organizationId);
      if (!current) { navigate('/organizations', { replace: true }); return; }
      setOrganization(current); setProjects(projectsResponse.data);
      try { const analyticsResponse = await api.get<Analytics>(`/organizations/${organizationId}/analytics`); setAnalytics(analyticsResponse.data); } catch { setAnalytics(null); }
    } catch { setError('We could not load this workspace. Your session may have expired.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { void loadWorkspace(); }, [organizationId]);
  const activeProjects = useMemo(() => analytics?.projects.active ?? projects.filter((project) => !['completed', 'archived'].includes(project.status.toLowerCase())).length, [analytics, projects]);
  const signOut = () => { logout(); navigate('/login', { replace: true }); };
  const activeView = searchParams.get('view') ?? 'overview';
  const navigationItems: WorkspaceNavigationItem[] = [
    { key: 'overview', label: 'Overview', icon: Activity, to: `/workspace/${organizationId}` },
    { key: 'projects', label: 'Projects', icon: FolderKanban, to: `/workspace/${organizationId}?view=projects` },
    { key: 'organizations', label: 'Organizations', icon: Users, to: '/organizations' },
    { key: 'team', label: 'Team & access', icon: Users, to: `/workspace/${organizationId}?view=team` },
    { key: 'operations', label: 'Operations', icon: Activity, to: `/workspace/${organizationId}?view=operations` },
  ];
  const mobileView = searchParams.get('view');
  if (mobileView === 'projects') return <Suspense fallback={<State text="Loading projects…" />}><WorkspaceViewWithMobileNav items={navigationItems} activeView="projects" onSignOut={signOut}><ProjectsPage /></WorkspaceViewWithMobileNav></Suspense>;
  if (mobileView === 'team') return <Suspense fallback={<State text="Loading team…" />}><WorkspaceViewWithMobileNav items={navigationItems} activeView="team" onSignOut={signOut}><TeamPage /></WorkspaceViewWithMobileNav></Suspense>;
  if (mobileView === 'operations') return <Suspense fallback={<State text="Loading operations…" />}><WorkspaceViewWithMobileNav items={navigationItems} activeView="operations" onSignOut={signOut}><OperationsPage /></WorkspaceViewWithMobileNav></Suspense>;
  if (mobileView === 'audit') return <Suspense fallback={<State text="Loading audit logs…" />}><WorkspaceViewWithMobileNav items={navigationItems} activeView="audit" onSignOut={signOut}><AuditLogsPage /></WorkspaceViewWithMobileNav></Suspense>;

  return <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#11121b] dark:text-slate-100">
    <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-[#171923] px-5 py-6 text-slate-300 md:flex md:flex-col dark:border-white/10"><Link to="/organizations" className="mb-10 flex items-center" aria-label="Nexora organizations"><Brand className="h-10 max-w-[9.5rem]" /></Link><p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Workspace</p><WorkspaceNavigation items={navigationItems} activeView={activeView} /><button type="button" onClick={signOut} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-indigo-400"><LogOut size={17} aria-hidden="true" />Sign out</button></aside>
    <main className="md:pl-64"><header className="flex items-center justify-between border-b border-slate-200 bg-white/80 px-5 py-4 backdrop-blur md:px-10 dark:border-white/10 dark:bg-[#11121b]/80"><div className="flex items-center gap-3"><MobileWorkspaceNavigation items={navigationItems} activeView={activeView} onSignOut={signOut} triggerClassName="rounded-lg border border-slate-200 p-2 hover:bg-slate-100 dark:border-white/10 dark:hover:bg-white/10" /><div><Link to="/organizations" className="mb-1 flex items-center gap-1 text-xs text-slate-500"><ArrowLeft size={14} aria-hidden="true" />All organizations</Link><h1 className="text-xl font-semibold">{organization?.name ?? 'Workspace'}</h1></div></div><div className="flex items-center gap-3"><AppearanceSwitcher /><button type="button" onClick={() => void loadWorkspace()} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-white/10 dark:hover:bg-white/10" aria-label="Refresh workspace"><RefreshCw size={17} aria-hidden="true" /></button></div></header>
      <section className="mx-auto max-w-6xl space-y-8 p-5 md:p-10">{loading && <State text="Loading workspace…" />}{error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">{error}</div>}{!loading && !error && <><div><p className="text-sm text-slate-500">{organization?.role?.name ?? 'Member'} workspace</p><h2 className="mt-1 text-3xl font-semibold tracking-tight">Good to see you.</h2></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Total projects" value={analytics?.projects.total ?? projects.length} icon={<FolderKanban size={18} />} /><Metric label="Active projects" value={activeProjects} icon={<Activity size={18} />} /><Metric label="Tasks" value={analytics?.tasks.total ?? 0} icon={<Activity size={18} />} /><Metric label="Overdue tasks" value={analytics?.tasks.overdue ?? 0} icon={<Activity size={18} />} /></div><div className="grid gap-4 sm:grid-cols-2"><Metric label="Pending requests" value={analytics?.requests.pending ?? 0} icon={<Activity size={18} />} /><Metric label="Pending approvals" value={analytics?.approvals.pending ?? 0} icon={<Activity size={18} />} /></div>{analytics && <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/[0.03]"><div className="mb-5"><h3 className="font-semibold">Task distribution</h3><p className="text-sm text-slate-500">Current task volume by status.</p></div><p className="sr-only">Task counts by status: {analytics.tasks.byStatus.map((item) => `${item.status}: ${item.count}`).join(', ') || 'No tasks recorded.'}</p><Suspense fallback={<div className="flex h-56 items-center justify-center text-sm text-slate-500" role="status">Loading chart…</div>}><TaskDistributionChart data={analytics.tasks.byStatus} /></Suspense></div>}<div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/[0.03]"><div className="mb-5 flex items-center justify-between"><div><h3 className="font-semibold">Projects</h3><p className="text-sm text-slate-500">Live projects from this organization.</p></div><button type="button" onClick={() => navigate(`/workspace/${organizationId}?view=projects`)} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"><Plus size={16} aria-hidden="true" />New project</button></div>{projects.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-white/15">No projects yet. Create the first project to start tracking work.</div> : <div className="divide-y divide-slate-200 dark:divide-white/10">{projects.map((project) => <div key={project.id} className="flex items-center justify-between gap-4 py-4"><div><p className="font-medium">{project.name}</p><p className="mt-1 text-sm text-slate-500">{project.description || 'No description provided'}</p></div><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium capitalize text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">{project.status}</span></div>)}</div>}</div></>}</section></main>
  </div>;
}

function WorkspaceNavigation({ items, activeView, onNavigate, light = false }: { items: WorkspaceNavigationItem[]; activeView: string; onNavigate?: () => void; light?: boolean }) {
  return <nav aria-label="Workspace" className="space-y-1">{items.map(({ key, label, icon: Icon, to }) => <Link key={key} to={to} onClick={onNavigate} aria-current={activeView === key ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition focus-visible:outline-2 focus-visible:outline-indigo-500 ${activeView === key ? (light ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-200' : 'bg-white/10 text-white') : (light ? 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10' : 'text-slate-300 hover:bg-white/10')}`}><Icon size={17} aria-hidden="true" />{label}</Link>)}</nav>;
}

function MobileWorkspaceNavigation({ items, activeView, onSignOut, triggerClassName = '' }: { items: WorkspaceNavigationItem[]; activeView: string; onSignOut: () => void; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', closeOnEscape); };
  }, [open]);
  return <><button type="button" onClick={() => setOpen(true)} className={`md:hidden focus-visible:outline-2 focus-visible:outline-indigo-500 ${triggerClassName}`} aria-label="Open workspace navigation" aria-controls="mobile-workspace-navigation" aria-expanded={open}><Menu size={19} aria-hidden="true" /></button>{open && <div className="fixed inset-0 z-50 md:hidden" role="presentation"><button type="button" className="absolute inset-0 bg-slate-950/50" onClick={() => setOpen(false)} aria-label="Close navigation" /><aside id="mobile-workspace-navigation" role="dialog" aria-modal="true" aria-label="Workspace navigation" className="relative flex h-full w-[min(19rem,85vw)] flex-col border-r border-slate-200 bg-white px-5 py-6 text-slate-700 shadow-2xl dark:border-white/10 dark:bg-[#171923] dark:text-slate-300"><div className="mb-8 flex items-center justify-between"><Link to="/organizations" onClick={() => setOpen(false)} aria-label="Nexora organizations"><Brand className="h-9 max-w-[9.5rem]" /></Link><button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:bg-white/10" aria-label="Close navigation"><X size={19} aria-hidden="true" /></button></div><p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Workspace</p><WorkspaceNavigation items={items} activeView={activeView} onNavigate={() => setOpen(false)} light /><button type="button" onClick={() => { setOpen(false); onSignOut(); }} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-300 dark:hover:bg-white/10"><LogOut size={17} aria-hidden="true" />Sign out</button></aside></div>}</>;
}

function WorkspaceViewWithMobileNav({ items, activeView, onSignOut, children }: { items: WorkspaceNavigationItem[]; activeView: string; onSignOut: () => void; children: ReactNode }) { return <><MobileWorkspaceNavigation items={items} activeView={activeView} onSignOut={onSignOut} triggerClassName="fixed left-4 top-4 z-40 rounded-lg border border-slate-200 bg-white/90 p-2 shadow-sm backdrop-blur dark:border-white/10 dark:bg-[#171923]/90" />{children}</>; }
function Metric({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) { return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.03]"><div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300">{icon}</div><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>; }
function State({ text }: { text: string }) { return <div role="status" className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500 dark:border-white/10 dark:bg-white/[0.03]">{text}</div>; }
