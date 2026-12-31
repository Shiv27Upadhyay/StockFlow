import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { InventoryFormModal } from '../components/inventory/InventoryFormModal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  createInventoryLogRequest,
  fetchIngredients,
  fetchInventoryLogs,
  fetchOutlets,
  updateInventoryLogRequest,
} from '../services/api';
import type { Ingredient } from '../types/ingredient';
import type {
  CreateInventoryPayload,
  DailyInventoryLog,
  InventoryLogStatus,
  InventorySummary,
  UpdateInventoryPayload,
} from '../types/inventory';
import type { Outlet, PaginationMeta } from '../types/outlet';

const PAGE_SIZE = 15;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function formatQty(val: string): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return val;
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

function renderStatusBadge(status: InventoryLogStatus) {
  switch (status) {
    case 'OK':
      return <Badge variant="success">OK</Badge>;
    case 'LOW_STOCK':
      return <Badge variant="warning">Low Stock</Badge>;
    case 'CHECK_CLOSING_GT_AVAIL':
      return <Badge variant="danger">Closing &gt; Avail</Badge>;
    case 'CHECK_WASTE_GT_USED':
      return <Badge variant="warning">Waste &gt; Used</Badge>;
    case 'NEEDS_REVIEW':
      return <Badge variant="danger">Needs Review</Badge>;
  }
}

export function DailyInventoryPage() {
  const { user, activeOutletId, hasPermission } = useAuth();
  const canWrite = hasPermission('inventory:write');
  const canApproveEdit = hasPermission('inventory:approve_edit');
  const isGlobalScope = Boolean(user?.role.isGlobalScope);

  const [logs, setLogs] = useState<DailyInventoryLog[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalRecords: 0,
    lowStockCount: 0,
    alertCount: 0,
    totalOpeningQty: '0.000',
    totalReceivedQty: '0.000',
    totalUsedQty: '0.000',
    totalWasteQty: '0.000',
    totalClosingQty: '0.000',
  });
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [outlets, setOutlets] = useState<Array<Pick<Outlet, 'id' | 'code' | 'name'>>>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [outletFilter, setOutletFilter] = useState<string>(
    activeOutletId && activeOutletId !== 'ALL' ? activeOutletId : 'ALL',
  );
  const [ingredientFilter, setIngredientFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InventoryLogStatus>('ALL');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<DailyInventoryLog | null>(null);

  // Sync outlet filter when global topbar outlet changes
  useEffect(() => {
    if (activeOutletId && activeOutletId !== 'ALL') {
      setOutletFilter(activeOutletId);
      setPage(1);
    } else if (isGlobalScope && activeOutletId === 'ALL') {
      setOutletFilter('ALL');
      setPage(1);
    }
  }, [activeOutletId, isGlobalScope]);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load filter dropdown options (outlets + ingredients)
  useEffect(() => {
    const controller = new AbortController();

    if (isGlobalScope) {
      fetchOutlets({ isActive: true, limit: 100 }, controller.signal)
        .then((res) => {
          setOutlets(res.data.map((o) => ({ id: o.id, code: o.code, name: o.name })));
        })
        .catch(() => {
          // ignore transient failure
        });
    } else if (user) {
      setOutlets(user.outlets.map((o) => ({ id: o.id, code: o.code, name: o.name })));
    }

    fetchIngredients({ limit: 100 }, controller.signal)
      .then((res) => setIngredients(res.data))
      .catch(() => {
        // ignore transient failure
      });

    return () => controller.abort();
  }, [isGlobalScope, user]);

  const loadLogs = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchInventoryLogs(
          {
            page,
            limit: PAGE_SIZE,
            search: searchQuery || undefined,
            outletId: outletFilter === 'ALL' ? undefined : outletFilter,
            ingredientId: ingredientFilter === 'ALL' ? undefined : ingredientFilter,
            logDate: dateFilter || undefined,
            status: statusFilter === 'ALL' ? undefined : statusFilter,
          },
          signal,
        );
        setLogs(res.data);
        setPagination(res.pagination);
        setSummary(res.summary);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load daily inventory logs.');
      } finally {
        setLoading(false);
      }
    },
    [page, searchQuery, outletFilter, ingredientFilter, dateFilter, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLogs(controller.signal);
    return () => controller.abort();
  }, [loadLogs]);

  const handleSave = async (payload: CreateInventoryPayload | UpdateInventoryPayload) => {
    if (editingLog) {
      const res = await updateInventoryLogRequest(editingLog.id, payload as UpdateInventoryPayload);
      setFeedback({
        type: 'success',
        message: `Inventory log ${res.data.recordCode} updated (Rev #${res.data.revision}).`,
      });
    } else {
      const res = await createInventoryLogRequest(payload as CreateInventoryPayload);
      setFeedback({
        type: 'success',
        message: `Inventory log ${res.data.recordCode} recorded.`,
      });
    }
    await loadLogs();
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setOutletFilter(isGlobalScope ? 'ALL' : (outlets[0]?.id ?? 'ALL'));
    setIngredientFilter('ALL');
    setDateFilter('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const canEditLog = (log: DailyInventoryLog): { allowed: boolean; reason?: string } => {
    if (!canWrite) return { allowed: false, reason: 'No write permission' };
    if (canApproveEdit) return { allowed: true };
    if (log.lockedAt) return { allowed: false, reason: 'Locked — requires Central Admin' };
    const ageMs = Date.now() - new Date(log.createdAt).getTime();
    if (ageMs > TWENTY_FOUR_HOURS_MS) {
      return { allowed: false, reason: 'Older than 24h — requires Central Admin' };
    }
    return { allowed: true };
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    outletFilter !== 'ALL' ||
    ingredientFilter !== 'ALL' ||
    Boolean(dateFilter) ||
    statusFilter !== 'ALL';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Daily Inventory Logs
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track daily opening stock, receipts, total usage, waste reconciliation, and physical
            closing counts across outlets.
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setEditingLog(null);
              setModalOpen(true);
            }}
            disabled={outlets.length === 0 || ingredients.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-sky-700 disabled:bg-sky-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Record Daily Stock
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

      {/* Summary KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Filtered Records</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalRecords}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Low-Stock Rows</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-semibold tabular-nums text-amber-700">
            {summary.lowStockCount}
            {summary.lowStockCount > 0 && (
              <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" />
            )}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Data Check Alerts</p>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              summary.alertCount > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {summary.alertCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Total Waste (incl. in Used)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {formatQty(summary.totalWasteQty)}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search code or item…"
              aria-label="Search inventory logs"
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

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by date"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | InventoryLogStatus);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="ALL">All Statuses</option>
              <option value="OK">OK</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="CHECK_CLOSING_GT_AVAIL">Closing &gt; Avail</option>
              <option value="CHECK_WASTE_GT_USED">Waste &gt; Used</option>
              <option value="NEEDS_REVIEW">Needs Review</option>
            </select>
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
      </Card>

      {/* Table */}
      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading daily inventory logs…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </Card>
      ) : logs.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <ClipboardList className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No inventory logs found</p>
          <p className="text-xs text-slate-500">
            {hasActiveFilters
              ? 'Try adjusting or clearing your filters.'
              : 'Record your first daily inventory count to get started.'}
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3.5 py-3">Record</th>
                  <th className="px-3.5 py-3">Date</th>
                  <th className="px-3.5 py-3">Outlet</th>
                  <th className="px-3.5 py-3">Ingredient</th>
                  <th className="px-3.5 py-3 text-right">Opening</th>
                  <th className="px-3.5 py-3 text-right">Received</th>
                  <th className="px-3.5 py-3 text-right">Used</th>
                  <th className="px-3.5 py-3 text-right">Waste</th>
                  <th className="px-3.5 py-3 text-right">Closing</th>
                  <th className="px-3.5 py-3">Status</th>
                  {canWrite && <th className="px-3.5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {logs.map((log) => {
                  const editState = canEditLog(log);
                  return (
                    <tr key={log.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-3.5 py-3">
                        <span className="font-mono text-[11px] font-semibold text-slate-700">
                          {log.recordCode}
                        </span>
                        {log.revision > 1 && (
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            v{log.revision}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 tabular-nums text-slate-600">{log.logDate}</td>
                      <td className="px-3.5 py-3">
                        <p className="font-medium text-slate-800">{log.outlet.code}</p>
                        <p className="max-w-36 truncate text-[11px] text-slate-500">
                          {log.outlet.name}
                        </p>
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-medium text-slate-900">{log.ingredient.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {log.ingredient.code} · {log.unitSnapshot}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                        {formatQty(log.openingStock)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-emerald-700">
                        {Number(log.receivedQty) > 0 ? `+${formatQty(log.receivedQty)}` : '0'}
                      </td>
                      <td className="px-3.5 py-3 text-right font-medium tabular-nums text-slate-900">
                        {formatQty(log.totalUsedQty)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-amber-700">
                        {formatQty(log.wasteQty)}
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <p className="font-semibold tabular-nums text-slate-900">
                          {formatQty(log.closingStock)}
                        </p>
                        <p className="text-[10px] tabular-nums text-slate-400">
                          min {formatQty(log.reorderLevelSnapshot)}
                        </p>
                      </td>
                      <td className="px-3.5 py-3">{renderStatusBadge(log.status)}</td>
                      {canWrite && (
                        <td className="px-3.5 py-3 text-right">
                          {editState.allowed ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLog(log);
                                setModalOpen(true);
                              }}
                              aria-label={`Edit ${log.recordCode}`}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                          ) : (
                            <span
                              title={editState.reason}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-400"
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Locked
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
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

      {canWrite && (
        <InventoryFormModal
          open={modalOpen}
          log={editingLog}
          outlets={outlets}
          ingredients={ingredients}
          defaultOutletId={outletFilter !== 'ALL' ? outletFilter : undefined}
          defaultDate={dateFilter || undefined}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSave}
        />
      )}
    </div>
  );
}
