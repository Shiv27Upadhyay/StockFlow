import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  ApiError,
  createUserRequest,
  fetchOutlets,
  fetchRoles,
  fetchUsers,
  updateUserRequest,
  updateUserStatusRequest,
} from '../../services/api';
import type {
  CreateUserPayload,
  ManagedUser,
  RoleOption,
  UpdateUserPayload,
} from '../../types/governance';
import type { Outlet, PaginationMeta } from '../../types/outlet';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { UserFormModal } from './UserFormModal';

const PAGE_SIZE = 15;

export function UserManagementPanel() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [outlets, setOutlets] = useState<Array<Pick<Outlet, 'id' | 'code' | 'name'>>>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<ManagedUser | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRoles(controller.signal)
      .then((res) => setRoles(res.data))
      .catch(() => {});
    fetchOutlets({ isActive: true, limit: 100 }, controller.signal)
      .then((res) => setOutlets(res.data.map((o) => ({ id: o.id, code: o.code, name: o.name }))))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchUsers(
          {
            page,
            limit: PAGE_SIZE,
            search: searchQuery || undefined,
            roleId: roleFilter === 'ALL' ? undefined : roleFilter,
            isActive: statusFilter === 'ALL' ? undefined : statusFilter === 'active',
          },
          signal,
        );
        setUsers(res.data);
        setPagination(res.pagination);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load users.');
      } finally {
        setLoading(false);
      }
    },
    [page, searchQuery, roleFilter, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  const handleSaveUser = async (payload: CreateUserPayload | UpdateUserPayload) => {
    if (editingUser) {
      const res = await updateUserRequest(editingUser.id, payload as UpdateUserPayload);
      setFeedback({ type: 'success', message: `User "${res.data.fullName}" updated.` });
    } else {
      const res = await createUserRequest(payload as CreateUserPayload);
      setFeedback({ type: 'success', message: `User "${res.data.fullName}" created.` });
    }
    await loadUsers();
  };

  const handleToggleStatus = async (target: ManagedUser) => {
    setTogglingId(target.id);
    setFeedback(null);
    try {
      const nextActive = !target.isActive;
      await updateUserStatusRequest(target.id, nextActive);
      setConfirmToggle(null);
      setFeedback({
        type: 'success',
        message: `User "${target.fullName}" ${nextActive ? 'reactivated' : 'deactivated'}.`,
      });
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update user status.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Manage StockFlow user accounts, role assignments, and outlet access scopes.
        </p>
        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add User
        </button>
      </div>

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

      {confirmToggle && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                {confirmToggle.isActive ? 'Deactivate' : 'Reactivate'} {confirmToggle.fullName} (
                {confirmToggle.email})?
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                {confirmToggle.isActive
                  ? 'Deactivating revokes all active sessions immediately and blocks sign-in.'
                  : 'Reactivating allows this user to sign in again with their assigned role.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmToggle(null)}
                disabled={togglingId !== null}
                className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleToggleStatus(confirmToggle)}
                disabled={togglingId !== null}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white disabled:opacity-60 ${
                  confirmToggle.isActive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {togglingId === confirmToggle.id && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                Confirm
              </button>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, or code…"
              aria-label="Search users"
              className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'active' | 'inactive');
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading users…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </Card>
      ) : users.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Users className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No users found</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3.5 py-3">User</th>
                  <th className="px-3.5 py-3">Role</th>
                  <th className="px-3.5 py-3">Assigned Outlets</th>
                  <th className="px-3.5 py-3">Last Login</th>
                  <th className="px-3.5 py-3">Status</th>
                  <th className="px-3.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-3">
                        <p className="font-medium text-slate-900">
                          {u.fullName}
                          {isSelf && (
                            <span className="ml-1.5 text-[10px] font-medium text-sky-600">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-3.5 py-3">
                        <Badge variant={u.role.isGlobalScope ? 'info' : 'neutral'}>
                          {u.role.name}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-3 text-slate-600">
                        {u.role.isGlobalScope ? (
                          <span className="text-slate-500">All Outlets (Global)</span>
                        ) : u.outlets.length === 0 ? (
                          <span className="text-amber-700">None assigned</span>
                        ) : (
                          <span>{u.outlets.map((o) => o.code).join(', ')}</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 tabular-nums text-slate-500">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-3.5 py-3">
                        <Badge variant={u.isActive ? 'success' : 'neutral'}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setModalOpen(true);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isSelf && u.isActive}
                            title={isSelf && u.isActive ? 'You cannot deactivate yourself' : undefined}
                            onClick={() => setConfirmToggle(u)}
                            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                              u.isActive
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Power className="h-3 w-3" aria-hidden="true" />
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} users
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

      <UserFormModal
        open={modalOpen}
        user={editingUser}
        roles={roles}
        outlets={outlets}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveUser}
      />
    </div>
  );
}
