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
import { ChartFrame } from '../components/ui/ChartFrame';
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
  const plannedModules = NAV_ITEMS.filter((item) => item.availability === 'planned');

  return (
    <>
      {/* Hero / Foundation Banner */}
      <Card className="border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2.5">
            <Badge variant="info">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Project Foundation Ready
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              StockFlow Operations Workspace
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Multi-outlet inventory, consumption, and food waste management platform expanding the
              Task 3 Digital Tracker into a full-stack PostgreSQL, Express, and React system.
              Core database schema and domain modules are intentionally unbuilt pending design
              approval.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRefreshHealth}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Verify API Health
            </button>
          </div>
        </div>
      </Card>

      {/* Live Infrastructure & Foundation Status */}
      <section aria-labelledby="foundation-heading" className="space-y-4">
        <h2 id="foundation-heading" className="text-base font-semibold text-slate-900">
          Foundation Status
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Live Express Health Card */}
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
            <h3 className="mt-4 text-sm font-semibold text-slate-900">Express API (`/api/health`)</h3>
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
                  : healthError ?? 'Start the Express server (`npm run dev:server`) to verify health.'}
              </p>
            )}
          </Card>

          {/* Prisma & PostgreSQL Card */}
          <Card className="p-5 hover:border-slate-300">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Database className="h-5 w-5" aria-hidden="true" />
              </div>
              <Badge variant="warning">Schema Pending</Badge>
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">PostgreSQL &amp; Prisma ORM</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Prisma initialised for PostgreSQL at <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">prisma/schema.prisma</code>.
              Domain models and migrations will be added after schema design approval.
            </p>
          </Card>

          {/* Frontend Shell Card */}
          <Card className="p-5 hover:border-slate-300 sm:col-span-2 lg:col-span-1">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <Badge variant="success">Configured</Badge>
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">Frontend Shell</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                React 19 + Vite + TypeScript + Tailwind CSS v4
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                React Router + Motion + Lucide + Recharts
              </li>
            </ul>
          </Card>
        </div>
      </section>

      {/* Planned Modules Grid (No fake operational metrics) */}
      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="modules-heading" className="text-base font-semibold text-slate-900">
            Planned Operations Modules
          </h2>
          <span className="text-xs text-slate-500">
            Migrating logic from Task 3 Digital Tracker (12-outlet cloud-kitchen scope)
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plannedModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.id}
                to={mod.path}
                className="group block rounded-xl border border-slate-200/90 bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors group-hover:bg-sky-50 group-hover:text-sky-700">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <Badge variant="neutral">Pending Build</Badge>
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

      {/* Honest Analytics Chart Shell */}
      <section aria-labelledby="charts-heading" className="space-y-4">
        <h2 id="charts-heading" className="text-base font-semibold text-slate-900">
          Analytics Visualisation Shell
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartFrame
            title="Estimated Waste Cost by Outlet"
            description="Will render outlet-level INR waste cost once PostgreSQL tables and analytics APIs are built."
          />
          <ChartFrame
            title="Waste Cost by Ingredient & Reason"
            description="Will render ingredient and reason breakdowns from live reconciled records."
          />
        </div>
      </section>
    </>
  );
}
