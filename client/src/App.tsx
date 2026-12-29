import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider } from './context/AuthContext';
import { useHealthCheck } from './hooks/useHealthCheck';
import { LoginPage } from './pages/LoginPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { OverviewPage } from './pages/OverviewPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { NAV_ITEMS } from './utils/navigation';

function AuthenticatedApp() {
  const { pathname } = useLocation();
  const { state, data, error, latencyMs, refresh } = useHealthCheck();

  const currentItem =
    pathname === '/unauthorized'
      ? { label: 'Access Restricted' }
      : (NAV_ITEMS.find((item) => item.path === pathname) ?? NAV_ITEMS[0]);

  useEffect(() => {
    document.title = `${currentItem.label} | StockFlow`;
  }, [currentItem.label]);

  return (
    <AppShell
      pageTitle={currentItem.label}
      healthState={state}
      latencyMs={latencyMs}
      onRefreshHealth={refresh}
    >
      <Routes>
        <Route
          path="/"
          element={
            <OverviewPage
              healthState={state}
              healthData={data}
              healthError={error}
              latencyMs={latencyMs}
              onRefreshHealth={refresh}
            />
          }
        />
        {NAV_ITEMS.filter((item) => item.availability === 'planned').map((mod) => (
          <Route
            key={mod.id}
            path={mod.path}
            element={
              <ProtectedRoute
                allowedRoles={mod.allowedRoles}
                requiredPermissions={mod.requiredPermissions}
                requiredAnyPermission={mod.requiredAnyPermission}
              >
                <ModulePlaceholderPage module={mod} />
              </ProtectedRoute>
            }
          />
        ))}
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AuthenticatedApp />
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
