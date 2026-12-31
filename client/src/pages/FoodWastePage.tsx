import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { WasteFormModal } from '../components/waste/WasteFormModal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  createWasteEventRequest,
  fetchIngredients,
  fetchOutlets,
  fetchWasteEvents,
  fetchWasteReasons,
  fetchWasteSummary,
  updateWasteEventRequest,
  voidWasteEventRequest,
} from '../services/api';
import type { Ingredient } from '../types/ingredient';
import type { Outlet, PaginationMeta } from '../types/outlet';
import type {
  CreateWastePayload,
  FoodWasteEvent,
  UpdateWastePayload,
  WasteReason,
  WasteReconciliationStatus,
  WasteSummary,
} from '../types/waste';

const PAGE_SIZE = 15;

function formatInr(amount: string): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `₹${amount}`;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

function formatQty(val: string): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return val;
  return num.toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

function renderStatusBadge(event: FoodWasteEvent) {
  if (event.isVoided) return <Badge variant="neutral">Voided</Badge>;
  const status: WasteReconciliationStatus = event.reconciliationStatus;
  switch (status) {
    case 'MATCHED':
      return <Badge variant="success">Matched</Badge>;
    case 'NO_INVENTORY_ROW':
      return <Badge variant="info">Awaiting Log</Badge>;
    case 'CHECK_WASTE_GT_USED':
      return <Badge variant="danger">Waste &gt; Used</Badge>;
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
  }
}

export function FoodWastePage() {
  const { user, activeOutletId, hasPermission } = useAuth();
  const canCreate = hasPermission('waste:create');
  const canVoid = hasPermission('waste:void');
  const isGlobalScope = Boolean(user?.role.isGlobalScope);

  const [events, setEvents] = useState<FoodWasteEvent[]>([]);
  const [summary, setSummary] = useState<WasteSummary>({
    totalRecords: 0,
    totalWastedQty: '0.000',
    totalEstimatedCost: '0.00',
    byReason: [],
    byIngredient: [],
    byOutlet: [],
  });
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [outlets, setOutlets] = useState<Array<Pick<Outlet, 'id' | 'code' | 'name'>>>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [reasons, setReasons] = useState<WasteReason[]>([]);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [outletFilter, setOutletFilter] = useState<string>(
    activeOutletId && activeOutletId !== 'ALL' ? activeOutletId : 'ALL',
  );
  const [ingredientFilter, setIngredientFilter] = useState<string>('ALL');
  const [reasonFilter, setReasonFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [includeVoided, setIncludeVoided] = useState(false);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<FoodWasteEvent | null>(null);
  const [voidTarget, setVoidTarget] = useState<FoodWasteEvent | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  // Sync topbar outlet selection
  useEffect(() => {
    if (activeOutletId && activeOutletId !== 'ALL') {
      setOutletFilter(activeOutletId);
      setPage(1);
    } else if (isGlobalScope && activeOutletId === 'ALL') {
      setOutletFilter('ALL');
      setPage(1);
    }
  }, [activeOutletId, isGlobalScope]);

  // Debounce search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load reference options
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

    fetchIngredients({ limit: 100 }, controller.signal)
      .then((res) => setIngredients(res.data))
      .catch(() => {});

    fetchWasteReasons(controller.signal)
      .then((res) => setReasons(res.data))
      .catch(() => {});

    return () => controller.abort();
  }, [isGlobalScope, user]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const sharedFilters = {
        search: searchQuery || undefined,
        outletId: outletFilter === 'ALL' ? undefined : outletFilter,
        ingredientId: ingredientFilter === 'ALL' ? undefined : ingredientFilter,
        wasteReasonId: reasonFilter === 'ALL' ? undefined : reasonFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
      try {
        const [listRes, summaryRes] = await Promise.all([
          fetchWasteEvents(
            {
              page,
              limit: PAGE_SIZE,
              ...sharedFilters,
              includeVoided,
            },
            signal,
          ),
          fetchWasteSummary(sharedFilters, signal),
        ]);
        setEvents(listRes.data);
        setPagination(listRes.pagination);
        setSummary(summaryRes.data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load food waste records.');
      } finally {
        setLoading(false);
      }
    },
    [page, searchQuery, outletFilter, ingredientFilter, reasonFilter, startDate, endDate, includeVoided],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const handleSave = async (payload: CreateWastePayload | UpdateWastePayload) => {
    if (editingEvent) {
      const res = await updateWasteEventRequest(editingEvent.id, payload as UpdateWastePayload);
      setFeedback({ type: 'success', message: `Waste event ${res.data.wasteCode} updated.` });
    } else {
      const res = await createWasteEventRequest(payload as CreateWastePayload);
      setFeedback({ type: 'success', message: `Waste event ${res.data.wasteCode} logged.` });
    }
    await loadData();
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    if (voidReason.trim().length < 3) {
      setVoidError('Please provide a reason (at least 3 characters).');
      return;
    }
    setVoidSubmitting(true);
    setVoidError(null);
    setFeedback(null);
    try {
      const res = await voidWasteEventRequest(voidTarget.id, { voidReason: voidReason.trim() });
      setVoidTarget(null);
      setVoidReason('');
      setFeedback({
        type: 'success',
        message: `Waste event ${res.data.wasteCode} voided and reconciled.`,
      });
      await loadData();
    } catch (err) {
      setVoidError(err instanceof ApiError ? err.message : 'Unable to void waste event.');
    } finally {
      setVoidSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setOutletFilter(isGlobalScope ? 'ALL' : (outlets[0]?.id ?? 'ALL'));
    setIngredientFilter('ALL');
    setReasonFilter('ALL');
    setStartDate('');
    setEndDate('');
    setIncludeVoided(false);
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    outletFilter !== 'ALL' ||
    ingredientFilter !== 'ALL' ||
    reasonFilter !== 'ALL' ||
    Boolean(startDate) ||
    Boolean(endDate) ||
    includeVoided;

  const topReason = summary.byReason[0];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Food Waste</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track food waste incidents, reasons, INR cost snapshots, and daily inventory
            reconciliation without double deduction.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            disabled={outlets.length === 0 || ingredients.length === 0 || reasons.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-sky-700 disabled:bg-sky-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Log Waste
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
            )}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Void Confirmation Card */}
      {voidTarget && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="space-y-3">
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                Void waste event {voidTarget.wasteCode} ({formatQty(voidTarget.wastedQty)}{' '}
                {voidTarget.unitSnapshot} · {voidTarget.ingredient.name})?
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Voiding preserves the record for audit history, removes it from active waste totals,
                and reconciles the linked daily inventory log.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={voidReason}
                onChange={(e) => {
                  setVoidReason(e.target.value);
                  setVoidError(null);
                }}
                placeholder="Reason for voiding (required, min 3 chars)…"
                aria-label="Void reason"
                className="h-9 flex-1 rounded-lg border border-amber-300 bg-white px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVoidTarget(null);
                    setVoidReason('');
                    setVoidError(null);
                  }}
                  disabled={voidSubmitting}
                  className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmVoid()}
                  disabled={voidSubmitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {voidSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  Confirm Void
                </button>
              </div>
            </div>
            {voidError && <p className="text-xs font-medium text-rose-700">{voidError}</p>}
          </div>
        </Card>
      )}

      {/* Summary KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Active Waste Events</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalRecords}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Total Waste Quantity</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {formatQty(summary.totalWastedQty)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Estimated Waste Cost</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-rose-700">
            {formatInr(summary.totalEstimatedCost)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Top Reason (by Cost)</p>
          <p className="mt-1 truncate text-base font-semibold text-slate-900">
            {topReason ? topReason.label : '—'}
          </p>
          {topReason && (
            <p className="text-xs tabular-nums text-slate-500">
              {formatInr(topReason.totalCost)} · {topReason.count} event
              {topReason.count === 1 ? '' : 's'}
            </p>
          )}
        </Card>
      </div>

      {/* Breakdowns */}
      {summary.totalRecords > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-4">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              By Reason
            </h2>
            <ul className="space-y-1.5 text-xs">
              {summary.byReason.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700">{r.label}</span>
                  <span className="shrink-0 font-medium tabular-nums text-slate-900">
                    {formatInr(r.totalCost)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Top Ingredients
            </h2>
            <ul className="space-y-1.5 text-xs">
              {summary.byIngredient.slice(0, 5).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700">
                    {i.name}{' '}
                    <span className="text-slate-400">
                      ({formatQty(i.totalQty)} {i.baseUnit})
                    </span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-slate-900">
                    {formatInr(i.totalCost)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Top Outlets
            </h2>
            <ul className="space-y-1.5 text-xs">
              {summary.byOutlet.slice(0, 5).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700">
                    {o.code} · {o.name}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-slate-900">
                    {formatInr(o.totalCost)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search code or item…"
              aria-label="Search waste events"
              className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <select
            value={outletFilter}
            onChange={(e) => {
              setOutletFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by outlet"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            {(isGlobalScope || outlets.length > 1) && <option value="ALL">All Outlets</option>}
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code} · {o.name}
              </option>
            ))}
          </select>

          <select
            value={ingredientFilter}
            onChange={(e) => {
              setIngredientFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by ingredient"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="ALL">All Ingredients</option>
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} · {i.name}
              </option>
            ))}
          </select>

          <select
            value={reasonFilter}
            onChange={(e) => {
              setReasonFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by reason"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="ALL">All Reasons</option>
            {reasons.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            aria-label="Start date"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="End date"
              className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Clear filters"
                aria-label="Clear filters"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includeVoided}
              onChange={(e) => {
                setIncludeVoided(e.target.checked);
                setPage(1);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            Include voided records (excluded from summary totals)
          </label>
        </div>
      </Card>

      {/* Table */}
      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading food waste records…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </Card>
      ) : events.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Trash2 className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No waste records found</p>
          <p className="text-xs text-slate-500">
            {hasActiveFilters
              ? 'Try adjusting or clearing your filters.'
              : 'No food waste events have been logged yet.'}
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[58rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3.5 py-3">Code</th>
                  <th className="px-3.5 py-3">Date</th>
                  <th className="px-3.5 py-3">Outlet</th>
                  <th className="px-3.5 py-3">Ingredient</th>
                  <th className="px-3.5 py-3">Reason</th>
                  <th className="px-3.5 py-3 text-right">Qty</th>
                  <th className="px-3.5 py-3 text-right">Est. Cost</th>
                  <th className="px-3.5 py-3">Status</th>
                  {(canCreate || canVoid) && <th className="px-3.5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {events.map((ev) => (
                  <tr
                    key={ev.id}
                    className={`transition-colors hover:bg-slate-50/70 ${
                      ev.isVoided ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="px-3.5 py-3 font-mono text-[11px] font-semibold text-slate-700">
                      {ev.wasteCode}
                    </td>
                    <td className="px-3.5 py-3 tabular-nums text-slate-600">{ev.wasteDate}</td>
                    <td className="px-3.5 py-3">
                      <p className="font-medium text-slate-800">{ev.outlet.code}</p>
                      <p className="max-w-36 truncate text-[11px] text-slate-500">
                        {ev.outlet.name}
                      </p>
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="font-medium text-slate-900">{ev.ingredient.name}</p>
                      <p className="text-[11px] text-slate-500">{ev.ingredient.code}</p>
                    </td>
                    <td className="px-3.5 py-3 text-slate-700">
                      <p>{ev.wasteReason.label}</p>
                      {ev.notes && (
                        <p className="max-w-44 truncate text-[11px] text-slate-400">{ev.notes}</p>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right font-medium tabular-nums text-slate-900">
                      {formatQty(ev.wastedQty)} {ev.unitSnapshot}
                    </td>
                    <td className="px-3.5 py-3 text-right font-medium tabular-nums text-rose-700">
                      {formatInr(ev.estimatedCost)}
                    </td>
                    <td className="px-3.5 py-3">
                      {renderStatusBadge(ev)}
                      {ev.dailyInventoryLog && !ev.isVoided && (
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {ev.dailyInventoryLog.recordCode}
                        </p>
                      )}
                      {ev.isVoided && ev.voidReason && (
                        <p className="mt-0.5 max-w-36 truncate text-[10px] text-slate-500">
                          {ev.voidReason}
                        </p>
                      )}
                    </td>
                    {(canCreate || canVoid) && (
                      <td className="px-3.5 py-3 text-right">
                        {!ev.isVoided ? (
                          <div className="inline-flex items-center gap-1.5">
                            {canCreate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEvent(ev);
                                  setModalOpen(true);
                                }}
                                aria-label={`Edit ${ev.wasteCode}`}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                Edit
                              </button>
                            )}
                            {canVoid && (
                              <button
                                type="button"
                                onClick={() => {
                                  setVoidTarget(ev);
                                  setVoidReason('');
                                  setVoidError(null);
                                }}
                                aria-label={`Void ${ev.wasteCode}`}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                              >
                                <Ban className="h-3 w-3" aria-hidden="true" />
                                Void
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} record
            {pagination.total === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {canCreate && (
        <WasteFormModal
          open={modalOpen}
          event={editingEvent}
          outlets={outlets}
          ingredients={ingredients}
          reasons={reasons}
          defaultOutletId={outletFilter !== 'ALL' ? outletFilter : undefined}
          defaultDate={startDate || undefined}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSave}
        />
      )}
    </div>
  );
}
