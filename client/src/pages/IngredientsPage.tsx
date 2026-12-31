import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Package,
  Pencil,
  Plus,
  Power,
  Search,
  Tags,
} from 'lucide-react';
import { CategoryManagementModal } from '../components/ingredients/CategoryManagementModal';
import { IngredientFormModal } from '../components/ingredients/IngredientFormModal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  createIngredientRequest,
  fetchIngredientCategories,
  fetchIngredients,
  updateIngredientRequest,
} from '../services/api';
import type {
  CreateIngredientPayload,
  Ingredient,
  IngredientCategory,
  UpdateIngredientPayload,
} from '../types/ingredient';
import type { PaginationMeta } from '../types/outlet';

const PAGE_SIZE = 12;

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

export function IngredientsPage() {
  const { hasRole, hasPermission } = useAuth();
  const canManage = hasRole('CENTRAL_ADMIN') && hasPermission('ingredients:manage');

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [categories, setCategories] = useState<IngredientCategory[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [confirmToggleIngredient, setConfirmToggleIngredient] = useState<Ingredient | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadCategories = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetchIngredientCategories({}, signal);
      setCategories(res.data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Keep category filter graceful even if categories call fails transiently.
    }
  }, []);

  const loadIngredients = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchIngredients(
          {
            page,
            limit: PAGE_SIZE,
            search: searchQuery || undefined,
            categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
            isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
          },
          signal,
        );
        setIngredients(res.data);
        setPagination(res.pagination);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof ApiError ? err.message : 'Unable to load ingredients.');
      } finally {
        setLoading(false);
      }
    },
    [page, searchQuery, categoryFilter, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCategories(controller.signal);
    return () => controller.abort();
  }, [loadCategories]);

  useEffect(() => {
    const controller = new AbortController();
    void loadIngredients(controller.signal);
    return () => controller.abort();
  }, [loadIngredients]);

  const handleSaveIngredient = async (
    payload: CreateIngredientPayload | UpdateIngredientPayload,
  ) => {
    if (editingIngredient) {
      const res = await updateIngredientRequest(editingIngredient.id, payload);
      setFeedback({ type: 'success', message: `Ingredient ${res.data.code} updated.` });
    } else {
      const res = await createIngredientRequest(payload as CreateIngredientPayload);
      setFeedback({ type: 'success', message: `Ingredient ${res.data.code} created.` });
    }
    await Promise.all([loadIngredients(), loadCategories()]);
  };

  const handleToggleActive = async (ingredient: Ingredient) => {
    setTogglingId(ingredient.id);
    setFeedback(null);
    try {
      const nextActive = !ingredient.isActive;
      await updateIngredientRequest(ingredient.id, { isActive: nextActive });
      setConfirmToggleIngredient(null);
      setFeedback({
        type: 'success',
        message: `Ingredient ${ingredient.code} ${nextActive ? 'reactivated' : 'deactivated'}.`,
      });
      await Promise.all([loadIngredients(), loadCategories()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update ingredient status.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleCategoriesChanged = async () => {
    await Promise.all([loadCategories(), loadIngredients()]);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Ingredients &amp; Categories
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Standardised ingredient catalogue with unit governance, default reorder levels, and INR
            reference costs.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategoryModalOpen(true)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              <Tags className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Manage Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingIngredient(null);
                setIngredientModalOpen(true);
              }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Ingredient
            </button>
          </div>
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
      {confirmToggleIngredient && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                {confirmToggleIngredient.isActive ? 'Deactivate' : 'Reactivate'}{' '}
                {confirmToggleIngredient.code} · {confirmToggleIngredient.name}?
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                {confirmToggleIngredient.isActive
                  ? 'Deactivating marks this ingredient inactive while preserving all historical inventory and waste logs.'
                  : 'Reactivating makes this ingredient available for operational entries again.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmToggleIngredient(null)}
                disabled={togglingId !== null}
                className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleToggleActive(confirmToggleIngredient)}
                disabled={togglingId !== null}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white disabled:opacity-60 ${
                  confirmToggleIngredient.isActive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {togglingId === confirmToggleIngredient.id && (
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
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by code, name, or category…"
              aria-label="Search ingredients"
              className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="ingredient-category-filter"
                className="text-xs font-medium text-slate-600"
              >
                Category
              </label>
              <select
                id="ingredient-category-filter"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                    {!cat.isActive ? ' (Inactive)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="ingredient-status-filter"
                className="text-xs font-medium text-slate-600"
              >
                Status
              </label>
              <select
                id="ingredient-status-filter"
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
            </div>

            <span className="text-xs text-slate-500 tabular-nums">
              {pagination.total} ingredient{pagination.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </Card>

      {/* Content */}
      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
          Loading ingredients…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void loadIngredients()}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </Card>
      ) : ingredients.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Package className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">No ingredients found</p>
          <p className="text-xs text-slate-500">
            {searchQuery || categoryFilter !== 'all' || statusFilter !== 'all'
              ? 'Try adjusting your search, category, or status filter.'
              : 'No ingredients have been registered yet.'}
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3 text-right">Unit Cost</th>
                  <th className="px-4 py-3 text-right">Reorder Level</th>
                  <th className="px-4 py-3 text-right">Shelf Life</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {ingredients.map((ing) => (
                  <tr key={ing.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {ing.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{ing.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span>{ing.category.name}</span>
                      {!ing.category.isActive && (
                        <span className="ml-1.5 text-[10px] font-medium text-amber-700">
                          (Inactive)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {ing.baseUnit}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium tabular-nums text-slate-800">
                      {formatInr(ing.currentUnitCost)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600">
                      {Number(ing.defaultReorderLevel).toLocaleString('en-IN', {
                        maximumFractionDigits: 3,
                      })}{' '}
                      {ing.baseUnit}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600">
                      {ing.shelfLifeDays !== null ? `${ing.shelfLifeDays}d` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={ing.isActive ? 'success' : 'neutral'}>
                        {ing.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIngredient(ing);
                              setIngredientModalOpen(true);
                            }}
                            aria-label={`Edit ${ing.name}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmToggleIngredient(ing)}
                            aria-label={`${ing.isActive ? 'Deactivate' : 'Reactivate'} ${ing.name}`}
                            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                              ing.isActive
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Power className="h-3 w-3" aria-hidden="true" />
                            {ing.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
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
        <>
          <IngredientFormModal
            open={ingredientModalOpen}
            ingredient={editingIngredient}
            categories={categories}
            onClose={() => setIngredientModalOpen(false)}
            onSubmit={handleSaveIngredient}
          />
          <CategoryManagementModal
            open={categoryModalOpen}
            categories={categories}
            onClose={() => setCategoryModalOpen(false)}
            onChanged={handleCategoriesChanged}
          />
        </>
      )}
    </div>
  );
}
