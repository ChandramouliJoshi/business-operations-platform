
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

import Dashboard from './Dashboard';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import OrganizationSelectionPage from './pages/OrganizationSelectionPage';
import ProtectedRoute from './components/ProtectedRoute';
import AppearanceSwitcher from './components/AppearanceSwitcher';
import NotificationsPage from './pages/NotificationsPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import { useAuth } from './context/AuthContext';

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
