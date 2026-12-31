import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  ApiError,
  fetchAuditLogs,
  fetchAuditSummary,
  fetchOutlets,
} from '../../services/api';
import {
  AUDIT_ACTIONS,
  type AuditAction,
  type AuditLogEntry,
  type AuditSummary,
} from '../../types/governance';
import type { Outlet, PaginationMeta } from '../../types/outlet';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { AuditDetailModal } from './AuditDetailModal';

const PAGE_SIZE = 15;

export function AuditLogsPanel() {
  const { user } = useAuth();
  const isGlobalScope = Boolean(user?.role.isGlobalScope);

  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [summary, setSummary] = useState<AuditSummary>({
    totalEvents: 0,
    uniqueActors: 0,
    byAction: [],
    byEntityType: [],
  });
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [outlets, setOutlets] = useState<Array<Pick<Outlet, 'id' | 'code' | 'name'>>>([]);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'ALL' | AuditAction>('ALL');
  const [outletFilter, setOutletFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    if (isGlobalScope) {
      fetchOutlets({ limit: 100 }, controller.signal)
        .then((res) => setOutlets(res.data.map((o) => ({ id: o.id, code: o.code, name: o.name }))))
        .catch(() => {});
    } else if (user) {
      setOutlets(user.outlets.map((o) => ({ id: o.id, code: o.code, name: o.name })));
    }
    return () => controller.abort();
  }, [isGlobalScope, user]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const sharedFilters = {
        search: searchQuery || undefined,
        action: actionFilter === 'ALL' ? undefined : actionFilter,
        outletId: outletFilter === 'ALL' ? undefined : outletFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
      try {
        const [listRes, summaryRes] = await Promise.all([
          fetchAuditLogs({ page, limit: PAGE_SIZE, ...sharedFilters }, signal),
          fetchAuditSummary(sharedFilters, signal),
        ]);
        setEntries(listRes.data);
        setPagination(listRes.pagination);
        setSummary(summaryRes.data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load audit logs.');
      } finally {
        setLoading(false);
      }
    },
    [page, searchQuery, actionFilter, outletFilter, startDate, endDate],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const resetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setActionFilter('ALL');
    setOutletFilter('ALL');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    actionFilter !== 'ALL' ||
    outletFilter !== 'ALL' ||
    Boolean(startDate) ||
    Boolean(endDate);

  const topAction = summary.byAction[0];
  const topEntity = summary.byEntityType[0];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Audit Events</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalEvents}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Unique Actors</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {summary.uniqueActors}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Top Action</p>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {topAction ? `${topAction.action} (${topAction.count})` : '—'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Top Entity</p>
          <p className="mt-1 truncate text-base font-semibold text-slate-900">
            {topEntity ? `${topEntity.entityType} (${topEntity.count})` : '—'}
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search actor or entity…"
              aria-label="Search audit logs"
              className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value as 'ALL' | AuditAction);
              setPage(1);
            }}
            aria-label="Filter by action"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Actions</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={outletFilter}
            onChange={(e) => {
              setOutletFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by outlet"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Permitted Outlets</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code} · {o.name}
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
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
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
              className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                aria-label="Clear filters"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading audit logs…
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
      ) : entries.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <ShieldCheck className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No audit entries found</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3.5 py-3">Timestamp</th>
                  <th className="px-3.5 py-3">Actor</th>
                  <th className="px-3.5 py-3">Action</th>
                  <th className="px-3.5 py-3">Entity</th>
                  <th className="px-3.5 py-3">Outlet</th>
                  <th className="px-3.5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-3 tabular-nums text-slate-600">
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="font-medium text-slate-900">
                        {entry.actor?.fullName ?? 'System'}
                      </p>
                      <p className="text-[11px] text-slate-500">{entry.actor?.email ?? '—'}</p>
                    </td>
                    <td className="px-3.5 py-3">
                      <Badge
                        variant={
                          entry.action === 'VOID' || entry.action === 'DEACTIVATE' || entry.action === 'DELETE'
                            ? 'danger'
                            : entry.action === 'CREATE'
                              ? 'success'
                              : 'info'
                        }
                      >
                        {entry.action}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="font-medium text-slate-800">{entry.entityType}</p>
                      {entry.entityId && (
                        <p className="max-w-32 truncate font-mono text-[10px] text-slate-400">
                          {entry.entityId}
                        </p>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">
                      {entry.outlet ? `${entry.outlet.code}` : 'Global'}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} entries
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

      <AuditDetailModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
