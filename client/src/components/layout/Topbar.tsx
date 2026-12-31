import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  ShieldOff,
  Store,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { fetchOutlets } from '../../services/api';
import type { HealthConnectionState } from '../../types/health';
import type { Outlet } from '../../types/outlet';
import { Badge } from '../ui/Badge';

interface TopbarProps {
  pageTitle: string;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  healthState: HealthConnectionState;
  latencyMs: number | null;
  onRefreshHealth: () => void;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function Topbar({
  pageTitle,
  drawerOpen,
  onOpenDrawer,
  healthState,
  latencyMs,
  onRefreshHealth,
}: TopbarProps) {
  const { user, activeOutletId, setActiveOutletId, logout, logoutAll } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOutMode, setSigningOutMode] = useState<'none' | 'single' | 'all'>('none');
  const [apiOutlets, setApiOutlets] = useState<Pick<Outlet, 'id' | 'code' | 'name'>[]>([]);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const isSigningOut = signingOutMode !== 'none';
  const isGlobalScope = Boolean(user?.role.isGlobalScope);

  // Load real active outlets from GET /api/outlets for global-scope users.
  // Scoped users strictly see their assigned outlets from AuthContext.
  useEffect(() => {
    if (!user || !isGlobalScope) {
      setApiOutlets([]);
      return;
    }

    const controller = new AbortController();
    const load = () => {
      fetchOutlets({ isActive: true, limit: 100 }, controller.signal)
        .then((res) => {
          setApiOutlets(res.data.map((o) => ({ id: o.id, code: o.code, name: o.name })));
        })
        .catch(() => {
          // Keep existing fallback silently on transient fetch errors.
        });
    };

    load();
    window.addEventListener('stockflow:outlets-changed', load);
    return () => {
      controller.abort();
      window.removeEventListener('stockflow:outlets-changed', load);
    };
  }, [user, isGlobalScope]);

  // Close user menu on outside click or Escape key.
  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    if (isSigningOut) return;
    setMenuOpen(false);
    setSigningOutMode('single');
    try {
      await logout();
    } finally {
      setSigningOutMode('none');
    }
  };

  const handleLogoutAll = async () => {
    if (isSigningOut) return;
    setMenuOpen(false);
    setSigningOutMode('all');
    try {
      await logoutAll();
    } finally {
      setSigningOutMode('none');
    }
  };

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

  const renderOutletControl = () => {
    if (!user) return null;
    const isGlobal = user.role.isGlobalScope;
    const outlets = isGlobal && apiOutlets.length > 0 ? apiOutlets : user.outlets;

    // Global admin with no explicit outlet assignments: simple global badge.
    if (isGlobal && outlets.length === 0) {
      return (
        <div
          className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 md:inline-flex"
          title="Global outlet scope"
        >
          <Store className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
          <span>All Outlets</span>
        </div>
      );
    }

    // Scoped user with exactly one assigned outlet: simple indicator (no redundant dropdown).
    if (!isGlobal && outlets.length === 1) {
      const onlyOutlet = outlets[0];
      return (
        <div
          className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 md:inline-flex"
          title={onlyOutlet.name}
        >
          <Store className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
          <span className="max-w-44 truncate">
            {onlyOutlet.code} · {onlyOutlet.name}
          </span>
        </div>
      );
    }

    if (!isGlobal && outlets.length === 0) {
      return (
        <div className="hidden items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 md:inline-flex">
          <Store className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          <span>No outlet assigned</span>
        </div>
      );
    }

    return (
      <div className="hidden items-center gap-1.5 md:flex">
        <label htmlFor="topbar-outlet-select" className="sr-only">
          Active outlet
        </label>
        <div className="relative flex items-center">
          <Store
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <select
            id="topbar-outlet-select"
            value={activeOutletId ?? ''}
            onChange={(event) => {
              const nextValue = event.target.value;
              setActiveOutletId(nextValue === '' ? null : nextValue);
            }}
            className="h-9 max-w-52 rounded-lg border border-slate-200 bg-white pr-7 pl-8 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            {isGlobal && <option value="ALL">All Outlets</option>}
            {outlets.map((outlet) => (
              <option key={outlet.id} value={outlet.id}>
                {outlet.code} · {outlet.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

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

      <div className="flex items-center gap-2 sm:gap-2.5">
        {renderOutletControl()}
        <div className="hidden xl:block">{statusBadge}</div>
        <button
          type="button"
          onClick={onRefreshHealth}
          aria-label="Refresh backend health check"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 sm:px-3"
        >
          <RefreshCw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span className="hidden sm:inline">Health</span>
        </button>

        {user && (
          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              disabled={isSigningOut}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70 sm:pr-2.5"
            >
              {isSigningOut ? (
                <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[10px] font-semibold text-sky-300"
                >
                  {getInitials(user.fullName)}
                </span>
              )}
              <span className="hidden max-w-28 truncate sm:inline">{user.fullName}</span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:inline" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Account actions"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
              >
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                  <span className="mt-1.5 inline-flex items-center rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-sky-200/70">
                    {user.role.name}
                  </span>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={isSigningOut}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>Logout</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogoutAll}
                    disabled={isSigningOut}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <ShieldOff className="h-4 w-4 text-rose-500" aria-hidden="true" />
                    <span>Sign out all devices</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
