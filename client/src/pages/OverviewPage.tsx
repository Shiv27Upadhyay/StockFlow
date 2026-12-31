import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Server,
  Sparkles,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import { NAV_ITEMS } from '../utils/navigation';
import type { HealthCheckPayload, HealthConnectionState } from '../types/health';

interface OverviewPageProps {
  healthState: HealthConnectionState;
  healthData: HealthCheckPayload | null;
  healthError: string | null;
  latencyMs: number | null;
  onRefreshHealth: () => void;
}

export function OverviewPage({
  healthState,
  healthData,
  healthError,
  latencyMs,
  onRefreshHealth,
}: OverviewPageProps) {
  const { hasPermission } = useAuth();

  const operationalModules = NAV_ITEMS.filter((item) => {
    if (item.id === 'overview' || item.availability !== 'ready') return false;
    if (item.requiredPermissions && !item.requiredPermissions.every((p) => hasPermission(p))) {
      return false;
    }
    if (
      item.requiredAnyPermission &&
      !item.requiredAnyPermission.some((p) => hasPermission(p))
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <Card className="border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2.5">
            <Badge variant="success">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              All Core Modules Live
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              StockFlow Operations Workspace
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Multi-outlet inventory, consumption, food waste reconciliation, analytics, and audit
              management platform built on PostgreSQL, Prisma, Express, and React.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Link
              to="/analytics"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
            >
              Open Analytics
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={onRefreshHealth}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Verify API Health
            </button>
          </div>
        </div>
      </Card>

      {/* Live Infrastructure Status */}
      <section aria-labelledby="platform-status-heading" className="space-y-4">
        <h2 id="platform-status-heading" className="text-base font-semibold text-slate-900">
          Platform Status
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="p-5 hover:border-slate-300">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <Server className="h-5 w-5" aria-hidden="true" />
              </div>
              {healthState === 'connected' ? (
                <Badge variant="success">Connected</Badge>
              ) : healthState === 'checking' ? (
                <Badge variant="info">Checking</Badge>
              ) : (
                <Badge variant="danger">Offline</Badge>
              )}
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">Express API</h3>
            {healthState === 'connected' && healthData ? (
              <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Service</dt>
                  <dd className="font-medium text-slate-900">{healthData.service}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Environment</dt>
                  <dd className="font-medium text-slate-900">{healthData.environment}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Latency</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {latencyMs !== null ? `${latencyMs} ms` : '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                {healthState === 'checking'
                  ? 'Connecting to GET /api/health…'
                  : (healthError ?? 'Backend API is currently unreachable.')}
              </p>
            )}
          </Card>

          <Card className="p-5 hover:border-slate-300">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Database className="h-5 w-5" aria-hidden="true" />
              </div>
              <Badge variant="success">Active</Badge>
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">PostgreSQL &amp; Prisma ORM</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Relational schema with append-only stock movements, immutable audit logs, check
              constraints, and transactional balance reconciliation.
            </p>
          </Card>

          <Card className="p-5 hover:border-slate-300 sm:col-span-2 lg:col-span-1">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <Badge variant="success">Ready</Badge>
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">Security &amp; RBAC</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                JWT access tokens + HttpOnly rotating refresh cookies
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                Outlet-scoped permissions enforced server-side
              </li>
            </ul>
          </Card>
        </div>
      </section>

      {/* Live Modules Grid */}
      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="modules-heading" className="text-base font-semibold text-slate-900">
            Operations Modules
          </h2>
          <span className="text-xs text-slate-500">
            Showing modules permitted for your role
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {operationalModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.id}
                to={mod.path}
                className="group block rounded-xl border border-slate-200/90 bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700 transition-colors group-hover:bg-sky-100">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <Badge variant="success">Live</Badge>
                </div>
                <h3 className="mt-3.5 flex items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{mod.label}</span>
                  <ArrowRight
                    className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600"
                    aria-hidden="true"
                  />
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{mod.summary}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
