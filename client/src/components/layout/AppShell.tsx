import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import type { HealthConnectionState } from '../../types/health';

interface AppShellProps {
  pageTitle: string;
  healthState: HealthConnectionState;
  latencyMs: number | null;
  onRefreshHealth: () => void;
  children: ReactNode;
}

export function AppShell({
  pageTitle,
  healthState,
  latencyMs,
  onRefreshHealth,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-slate-50 text-slate-900">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Sidebar drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          pageTitle={pageTitle}
          drawerOpen={drawerOpen}
          onOpenDrawer={() => setDrawerOpen(true)}
          healthState={healthState}
          latencyMs={latencyMs}
          onRefreshHealth={onRefreshHealth}
        />

        <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div
            key={pageTitle}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="mx-auto max-w-6xl space-y-6"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
