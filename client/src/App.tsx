import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppShell } from './components/layout/AppShell';
import { useHealthCheck } from './hooks/useHealthCheck';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { OverviewPage } from './pages/OverviewPage';
import { NAV_ITEMS } from './utils/navigation';

function AppRoutes() {
  const { pathname } = useLocation();
  const { state, data, error, latencyMs, refresh } = useHealthCheck();

  const currentItem = NAV_ITEMS.find((item) => item.path === pathname) ?? NAV_ITEMS[0];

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
            element={<ModulePlaceholderPage module={mod} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </MotionConfig>
  );
}
