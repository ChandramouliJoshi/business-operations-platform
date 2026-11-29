
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import ProtectedRoute from './components/ProtectedRoute';
import AppearanceSwitcher from './components/AppearanceSwitcher';
import { useAuth } from './context/AuthContext';

const Dashboard = lazy(() => import('./Dashboard'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const OrganizationSelectionPage = lazy(() => import('./pages/OrganizationSelectionPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));

function RouteFallback() {
  return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500 dark:bg-[#11121b] dark:text-slate-300"><div role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm dark:border-white/10 dark:bg-white/[0.03]">Loading Nexora…</div></div>;
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#11121b]">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-100/20 border-t-indigo-500" />
      </div>
    );
  }

  return isAuthenticated ? (
    <Navigate to="/organizations" replace />
  ) : (
    <>{children}</>
  );
}

export default function App() {
  const { isAuthenticated, loading } = useAuth();

  return (
    <>
      <StandaloneAppearance />
      <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public routes */}
        <Route
          path="/"
          element={
            <PublicRoute>
              <LandingPage />
            </PublicRoute>
          }
        />

        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />

        <Route
          path="/register"
          element={
            <PublicRoute>
              <RegisterPage />
            </PublicRoute>
          }
        />

        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
        <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route
            path="/organizations"
            element={<OrganizationSelectionPage />}
          />

          <Route
            path="/workspace/:organizationId"
            element={<Dashboard />}
          />

          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>

        {/* Unknown routes */}
        <Route
          path="*"
          element={
            loading ? null : (
              <Navigate
                to={isAuthenticated ? '/organizations' : '/'}
                replace
              />
            )
          }
        />
      </Routes>
      </Suspense>
    </>
  );
}

function StandaloneAppearance() {
  const location = useLocation();
  const view = new URLSearchParams(location.search).get('view');
  const isStandaloneView =
    location.pathname === '/notifications' ||
    (location.pathname.startsWith('/workspace/') &&
      ['projects', 'team', 'operations', 'audit'].includes(view ?? ''));

  if (!isStandaloneView) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-5 z-[100]">
      <div className="mx-auto flex max-w-6xl justify-end px-5 md:px-10">
        <div className="pointer-events-auto">
          <AppearanceSwitcher />
        </div>
      </div>
    </div>
  );
}
