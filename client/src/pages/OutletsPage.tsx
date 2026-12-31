import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  Search,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { OutletFormModal } from '../components/outlets/OutletFormModal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  createOutletRequest,
  fetchOutlets,
  updateOutletRequest,
} from '../services/api';
import type {
  CreateOutletPayload,
  Outlet,
  PaginationMeta,
  UpdateOutletPayload,
} from '../types/outlet';

const PAGE_SIZE = 12;

export function OutletsPage() {
  const { hasRole, hasPermission } = useAuth();
  const canManage = hasRole('CENTRAL_ADMIN') && hasPermission('outlets:manage');

  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<Outlet | null>(null);
  const [confirmToggleOutlet, setConfirmToggleOutlet] = useState<Outlet | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadOutlets = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchOutlets(
          {
            page,
            limit: PAGE_SIZE,
            search: searchQuery || undefined,
            isActive:
              statusFilter === 'all' ? undefined : statusFilter === 'active',
          },
          signal,
        );
        setOutlets(res.data);
        setPagination(res.pagination);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load outlets.');
      } finally {
        setLoading(false);
      }
    },
    [page, searchQuery, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOutlets(controller.signal);
    return () => controller.abort();
  }, [loadOutlets]);

  const handleSaveOutlet = async (payload: CreateOutletPayload | UpdateOutletPayload) => {
    if (editingOutlet) {
      await updateOutletRequest(editingOutlet.id, payload);
      setFeedback({ type: 'success', message: `Outlet ${editingOutlet.code} updated.` });
    } else {
      const res = await createOutletRequest(payload as CreateOutletPayload);
      setFeedback({ type: 'success', message: `Outlet ${res.data.code} created.` });
    }
    window.dispatchEvent(new Event('stockflow:outlets-changed'));
    await loadOutlets();
  };

  const handleToggleActive = async (outlet: Outlet) => {
    setTogglingId(outlet.id);
    setFeedback(null);
    try {
      const nextActive = !outlet.isActive;
      await updateOutletRequest(outlet.id, { isActive: nextActive });
      setConfirmToggleOutlet(null);
      setFeedback({
        type: 'success',
        message: `Outlet ${outlet.code} ${nextActive ? 'reactivated' : 'deactivated'}.`,
      });
      window.dispatchEvent(new Event('stockflow:outlets-changed'));
      await loadOutlets();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update outlet status.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Outlets</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage cloud-kitchen outlets, zones, contacts, and operational status.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditingOutlet(null);
              setModalOpen(true);
            }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Outlet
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

      {/* Confirm Deactivate/Reactivate Banner */}
      {confirmToggleOutlet && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                {confirmToggleOutlet.isActive ? 'Deactivate' : 'Reactivate'}{' '}
                {confirmToggleOutlet.code} · {confirmToggleOutlet.name}?
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                {confirmToggleOutlet.isActive
                  ? 'Deactivating hides this outlet from active selection while preserving all historical logs and balances.'
                  : 'Reactivating makes this outlet available for operational logs and selection again.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmToggleOutlet(null)}
                disabled={togglingId !== null}
                className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleToggleActive(confirmToggleOutlet)}
                disabled={togglingId !== null}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white disabled:opacity-60 ${
                  confirmToggleOutlet.isActive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {togglingId === confirmToggleOutlet.id && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                Confirm
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by code, name, city, or manager…"
              aria-label="Search outlets"
              className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="outlet-status-filter" className="text-xs font-medium text-slate-600">
              Status
            </label>
            <select
              id="outlet-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <span className="ml-2 text-xs text-slate-500 tabular-nums">
              {pagination.total} outlet{pagination.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </Card>

      {/* Content */}
      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading outlets…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void loadOutlets()}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </Card>
      ) : outlets.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Store className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No outlets found</p>
          <p className="text-xs text-slate-500">
            {searchQuery || statusFilter !== 'all'
              ? 'Try adjusting your search or status filter.'
              : 'No outlets are assigned or registered yet.'}
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {outlets.map((outlet) => (
            <Card key={outlet.id} className="flex flex-col justify-between p-5 hover:border-slate-300">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                      {outlet.code}
                    </span>
                    <h2 className="mt-1.5 truncate text-sm font-semibold text-slate-900">
                      {outlet.name}
                    </h2>
                  </div>
                  <Badge variant={outlet.isActive ? 'success' : 'neutral'}>
                    {outlet.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <dl className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <dd className="truncate">{outlet.cityZone}</dd>
                  </div>
                  {outlet.managerName && (
                    <div className="flex items-center gap-2">
                      <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <dd className="truncate">{outlet.managerName}</dd>
                    </div>
                  )}
                  {outlet.contactInfo && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <dd className="truncate tabular-nums">{outlet.contactInfo}</dd>
                    </div>
                  )}
                  {outlet.address && (
                    <p className="pt-1 text-[11px] text-slate-500">{outlet.address}</p>
                  )}
                </dl>
              </div>

              {canManage && (
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOutlet(outlet);
                      setModalOpen(true);
                    }}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmToggleOutlet(outlet)}
                    className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      outlet.isActive
                        ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    {outlet.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages}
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

      {canManage && (
        <OutletFormModal
          open={modalOpen}
          outlet={editingOutlet}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSaveOutlet}
        />
      )}
    </div>
  );
}
