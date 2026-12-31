import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Loader2,
  Package,
  RotateCcw,
  Store,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { ChartFrame } from '../components/ui/ChartFrame';
import { useAuth } from '../hooks/useAuth';
import { ApiError, fetchDashboardAnalytics, fetchOutlets } from '../services/api';
import type { DashboardAnalytics } from '../types/dashboard';
import type { Outlet } from '../types/outlet';

function formatInr(amount: string | number): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `₹${amount}`;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

function formatQty(val: string | number): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  return num.toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

export function AnalyticsPage() {
  const { user, activeOutletId } = useAuth();
  const isGlobalScope = Boolean(user?.role.isGlobalScope);

  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [outlets, setOutlets] = useState<Array<Pick<Outlet, 'id' | 'code' | 'name'>>>([]);

  const [outletFilter, setOutletFilter] = useState<string>(
    activeOutletId && activeOutletId !== 'ALL' ? activeOutletId : 'ALL',
  );
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activityTab, setActivityTab] = useState<'movements' | 'inventory' | 'waste'>('movements');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync topbar outlet selection
  useEffect(() => {
    if (activeOutletId && activeOutletId !== 'ALL') {
      setOutletFilter(activeOutletId);
    } else if (isGlobalScope && activeOutletId === 'ALL') {
      setOutletFilter('ALL');
    }
  }, [activeOutletId, isGlobalScope]);

  // Load outlet filter options
  useEffect(() => {
    const controller = new AbortController();
    if (isGlobalScope) {
      fetchOutlets({ isActive: true, limit: 100 }, controller.signal)
        .then((res) =>
          setOutlets(res.data.map((o) => ({ id: o.id, code: o.code, name: o.name }))),
        )
        .catch(() => {});
    } else if (user) {
      setOutlets(user.outlets.map((o) => ({ id: o.id, code: o.code, name: o.name })));
    }
    return () => controller.abort();
  }, [isGlobalScope, user]);

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchDashboardAnalytics(
          {
            outletId: outletFilter === 'ALL' ? undefined : outletFilter,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          },
          signal,
        );
        setData(res.data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load dashboard analytics.');
      } finally {
        setLoading(false);
      }
    },
    [outletFilter, startDate, endDate],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const resetFilters = () => {
    setOutletFilter(isGlobalScope ? 'ALL' : (outlets[0]?.id ?? 'ALL'));
    setStartDate('');
    setEndDate('');
  };

  const hasCustomFilters = outletFilter !== 'ALL' || Boolean(startDate) || Boolean(endDate);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Dashboard &amp; Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Live multi-outlet inventory, consumption, food waste, and stock alert insights.
          </p>
        </div>
        {data && (
          <p className="text-xs text-slate-500 tabular-nums">
            Period: {data.filters.startDate} → {data.filters.endDate}
          </p>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="dash-outlet" className="text-xs font-medium text-slate-600">
              Outlet
            </label>
            <select
              id="dash-outlet"
              value={outletFilter}
              onChange={(e) => setOutletFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              {(isGlobalScope || outlets.length > 1) && <option value="ALL">All Outlets</option>}
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} · {o.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="dash-start" className="text-xs font-medium text-slate-600">
              From
            </label>
            <input
              id="dash-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="dash-end" className="text-xs font-medium text-slate-600">
              To
            </label>
            <input
              id="dash-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          {hasCustomFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-14 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading dashboard analytics…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <AlertCircle className="h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </Card>
      ) : !data ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <BarChart3 className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No analytics data available</p>
        </Card>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Active Outlets</span>
                <Store className="h-4 w-4 text-sky-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
                {data.overview.activeOutlets}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Active Ingredients</span>
                <Package className="h-4 w-4 text-sky-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
                {data.overview.activeIngredients}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Inventory Value</span>
                <Wallet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
                {formatInr(data.overview.totalInventoryValue)}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Low-Stock Items</span>
                <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-700">
                {data.overview.lowStockCount}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Out of Stock</span>
                <AlertCircle className="h-4 w-4 text-rose-500" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-rose-700">
                {data.overview.outOfStockCount}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Est. Waste Cost</span>
                <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-rose-700">
                {formatInr(data.waste.totalEstimatedCost)}
              </p>
            </Card>
          </div>

          {/* Period Inventory Summary Strip */}
          <Card className="p-4">
            <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <p className="text-slate-500">Logs in Period</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                  {data.overview.totalLogsInPeriod}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Opening</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                  {formatQty(data.inventory.totalOpeningQty)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Received</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700">
                  {formatQty(data.inventory.totalReceivedQty)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Used (incl. waste)</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                  {formatQty(data.inventory.totalUsedQty)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Normal Consumption</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-sky-700">
                  {formatQty(data.inventory.totalNormalConsumptionQty)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Waste Events</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-rose-700">
                  {data.waste.totalRecords} ({formatQty(data.waste.totalWastedQty)})
                </p>
              </div>
            </div>
          </Card>

          {/* Charts Grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartFrame
              title="Consumption & Waste Trend"
              description="Daily normal consumption vs food waste (waste is already included in total usage)."
            >
              {data.inventory.dailyTrend.length > 0 ? (
                <LineChart data={data.inventory.dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="normalConsumptionQty"
                    name="Normal Usage"
                    stroke="#0284c7"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="wasteQty"
                    name="Waste Qty"
                    stroke="#e11d48"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              ) : (
                <BarChart data={[]}>
                  <XAxis />
                  <YAxis />
                </BarChart>
              )}
            </ChartFrame>

            <ChartFrame
              title="Food Waste Cost Trend (INR)"
              description="Estimated waste cost across the selected date range (non-voided records only)."
            >
              {data.waste.wasteTrend.length > 0 ? (
                <BarChart data={data.waste.wasteTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(value) => formatInr(Number(value))} />
                  <Bar
                    dataKey="totalCost"
                    name="Waste Cost (INR)"
                    fill="#e11d48"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              ) : (
                <BarChart data={[]}>
                  <XAxis />
                  <YAxis />
                </BarChart>
              )}
            </ChartFrame>

            <ChartFrame
              title="Waste Cost by Reason (INR)"
              description="Breakdown of estimated food waste cost grouped by standardised reason."
            >
              {data.waste.byReason.length > 0 ? (
                <BarChart data={data.waste.byReason} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={110}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip formatter={(value) => formatInr(Number(value))} />
                  <Bar
                    dataKey="totalCost"
                    name="Waste Cost (INR)"
                    fill="#f59e0b"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              ) : (
                <BarChart data={[]}>
                  <XAxis />
                  <YAxis />
                </BarChart>
              )}
            </ChartFrame>

            <ChartFrame
              title="Outlet Waste Cost Comparison (INR)"
              description="Cross-outlet comparison of non-voided estimated waste cost in the selected period."
            >
              {data.byOutlet.length > 0 ? (
                <BarChart data={data.byOutlet}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(value) => formatInr(Number(value))} />
                  <Bar
                    dataKey="wasteCost"
                    name="Waste Cost (INR)"
                    fill="#0284c7"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              ) : (
                <BarChart data={[]}>
                  <XAxis />
                  <YAxis />
                </BarChart>
              )}
            </ChartFrame>
          </div>

          {/* Alerts & Recent Activity */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Stock Alerts */}
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Stock Alerts</h2>
                <Badge
                  variant={
                    data.overview.outOfStockCount > 0
                      ? 'danger'
                      : data.overview.lowStockCount > 0
                        ? 'warning'
                        : 'success'
                  }
                >
                  {data.overview.lowStockCount + data.overview.outOfStockCount} Active
                </Badge>
              </div>

              {data.alerts.outOfStock.length === 0 && data.alerts.lowStock.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  All tracked outlet stock balances are above reorder levels.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {data.alerts.outOfStock.map((a) => (
                    <li
                      key={`oos-${a.outletId}-${a.ingredientId}`}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {a.ingredientName}{' '}
                          <span className="font-normal text-slate-500">({a.outletCode})</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          On-hand: {formatQty(a.onHandQty)} {a.baseUnit} · Reorder:{' '}
                          {formatQty(a.reorderLevel)}
                        </p>
                      </div>
                      <Badge variant="danger">Out of Stock</Badge>
                    </li>
                  ))}
                  {data.alerts.lowStock.map((a) => (
                    <li
                      key={`low-${a.outletId}-${a.ingredientId}`}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {a.ingredientName}{' '}
                          <span className="font-normal text-slate-500">({a.outletCode})</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          On-hand: {formatQty(a.onHandQty)} {a.baseUnit} · Reorder:{' '}
                          {formatQty(a.reorderLevel)}
                        </p>
                      </div>
                      <Badge variant="warning">Low Stock</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Recent Activity */}
            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-medium">
                  {(
                    [
                      ['movements', 'Movements'],
                      ['inventory', 'Inventory'],
                      ['waste', 'Waste'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActivityTab(key)}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        activityTab === key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {activityTab === 'movements' && (
                <ul className="divide-y divide-slate-100 text-xs">
                  {data.recentActivity.movements.length === 0 ? (
                    <li className="py-6 text-center text-slate-500">No stock movements yet.</li>
                  ) : (
                    data.recentActivity.movements.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {m.ingredientName}{' '}
                            <span className="font-normal text-slate-500">({m.outletCode})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {m.movementType} · {m.movementDate}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-semibold tabular-nums ${
                            Number(m.quantityDelta) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {Number(m.quantityDelta) >= 0 ? '+' : ''}
                          {formatQty(m.quantityDelta)} {m.unitSnapshot}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              )}

              {activityTab === 'inventory' && (
                <ul className="divide-y divide-slate-100 text-xs">
                  {data.recentActivity.inventoryLogs.length === 0 ? (
                    <li className="py-6 text-center text-slate-500">No inventory logs yet.</li>
                  ) : (
                    data.recentActivity.inventoryLogs.map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {l.ingredientName}{' '}
                            <span className="font-normal text-slate-500">({l.outletCode})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {l.recordCode} · {l.logDate}
                          </p>
                        </div>
                        <span className="shrink-0 font-medium tabular-nums text-slate-700">
                          Close: {formatQty(l.closingStock)} {l.unitSnapshot}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              )}

              {activityTab === 'waste' && (
                <ul className="divide-y divide-slate-100 text-xs">
                  {data.recentActivity.wasteEvents.length === 0 ? (
                    <li className="py-6 text-center text-slate-500">No waste events yet.</li>
                  ) : (
                    data.recentActivity.wasteEvents.map((w) => (
                      <li key={w.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {w.ingredientName}{' '}
                            <span className="font-normal text-slate-500">({w.outletCode})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {w.reasonLabel} · {w.wasteDate}
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-rose-700">
                          {formatInr(w.estimatedCost)}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
