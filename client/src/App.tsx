import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider } from './context/AuthContext';
import { useHealthCheck } from './hooks/useHealthCheck';
import { LoginPage } from './pages/LoginPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { OverviewPage } from './pages/OverviewPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { NAV_ITEMS } from './utils/navigation';

const OutletsPage = lazy(() =>
  import('./pages/OutletsPage').then((m) => ({ default: m.OutletsPage })),
);
const IngredientsPage = lazy(() =>
  import('./pages/IngredientsPage').then((m) => ({ default: m.IngredientsPage })),
);
const DailyInventoryPage = lazy(() =>
  import('./pages/DailyInventoryPage').then((m) => ({ default: m.DailyInventoryPage })),
);
const FoodWastePage = lazy(() =>
  import('./pages/FoodWastePage').then((m) => ({ default: m.FoodWastePage })),
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const GovernancePage = lazy(() =>
  import('./pages/GovernancePage').then((m) => ({ default: m.GovernancePage })),
);

function RouteLoadingFallback() {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
      Loading module…
    </div>
  );
}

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
      <Suspense fallback={<RouteLoadingFallback />}>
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
          <Route
            path="/daily-stock"
            element={
              <ProtectedRoute requiredPermissions={['inventory:read']}>
                <DailyInventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/food-waste"
            element={
              <ProtectedRoute requiredPermissions={['waste:read']}>
                <FoodWastePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/outlets"
            element={
              <ProtectedRoute requiredPermissions={['outlets:read']}>
                <OutletsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ingredients"
            element={
              <ProtectedRoute requiredPermissions={['ingredients:read']}>
                <IngredientsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute requiredPermissions={['inventory:read']}>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/governance"
            element={
              <ProtectedRoute requiredAnyPermission={['audit:read', 'users:manage']}>
                <GovernancePage />
              </ProtectedRoute>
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
      </Suspense>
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
