import { Activity, Menu, RefreshCw } from 'lucide-react';
import { Badge } from '../ui/Badge';
import type { HealthConnectionState } from '../../types/health';

interface TopbarProps {
  pageTitle: string;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  healthState: HealthConnectionState;
  latencyMs: number | null;
  onRefreshHealth: () => void;
}

export function Topbar({
  pageTitle,
  drawerOpen,
  onOpenDrawer,
  healthState,
  latencyMs,
  onRefreshHealth,
}: TopbarProps) {
  const statusBadge =
    healthState === 'connected' ? (
      <Badge variant="success">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        API Online{latencyMs !== null ? ` · ${latencyMs}ms` : ''}
      </Badge>
    ) : healthState === 'checking' ? (
      <Badge variant="info">
        <Activity className="h-3 w-3" aria-hidden="true" />
        Checking API…
      </Badge>
    ) : (
      <Badge variant="warning">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        API Offline
      </Badge>
    );

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav-drawer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-500">StockFlow Platform</p>
          <p className="truncate text-sm font-semibold text-slate-900">{pageTitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden sm:block">{statusBadge}</div>
        <button
          type="button"
          onClick={onRefreshHealth}
          aria-label="Refresh backend health check"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span className="hidden sm:inline">Check Health</span>
        </button>
      </div>
    </header>
  );
}
