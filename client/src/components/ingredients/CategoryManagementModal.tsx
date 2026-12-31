import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Power,
  Tags,
  X,
} from 'lucide-react';
import {
  ApiError,
  createIngredientCategoryRequest,
  updateIngredientCategoryRequest,
} from '../../services/api';
import type { IngredientCategory } from '../../types/ingredient';
import { Badge } from '../ui/Badge';

interface CategoryManagementModalProps {
  open: boolean;
  categories: IngredientCategory[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}

const CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

export function CategoryManagementModal({
  open,
  categories,
  onClose,
  onChanged,
}: CategoryManagementModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [editingCategory, setEditingCategory] = useState<IngredientCategory | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState<IngredientCategory | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setFormOpen(false);
      setEditingCategory(null);
      setConfirmToggle(null);
      setFeedback(null);
      setFormError(null);
      setFieldErrors({});
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const startCreate = () => {
    setEditingCategory(null);
    setCode('');
    setName('');
    setDescription('');
    setSortOrder(String(categories.length + 1));
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  };

  const startEdit = (category: IngredientCategory) => {
    setEditingCategory(category);
    setCode(category.code);
    setName(category.name);
    setDescription(category.description ?? '');
    setSortOrder(String(category.sortOrder));
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      errors.code = 'Category code is required.';
    } else if (trimmedCode.length < 2 || trimmedCode.length > 30 || !CODE_PATTERN.test(trimmedCode)) {
      errors.code = 'Use 2–30 letters, numbers, hyphens, or underscores.';
    }

    if (name.trim().length < 2) {
      errors.name = 'Category name must be at least 2 characters.';
    } else if (name.trim().length > 80) {
      errors.name = 'Category name cannot exceed 80 characters.';
    }

    const parsedOrder = Number(sortOrder);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0 || parsedOrder > 9999) {
      errors.sortOrder = 'Sort order must be a whole number from 0 to 9999.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFeedback(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || null,
        sortOrder: Number(sortOrder),
      };

      if (editingCategory) {
        const res = await updateIngredientCategoryRequest(editingCategory.id, payload);
        setFeedback({ type: 'success', message: `Category "${res.data.name}" updated.` });
      } else {
        const res = await createIngredientCategoryRequest(payload);
        setFeedback({ type: 'success', message: `Category "${res.data.name}" created.` });
      }

      setFormOpen(false);
      setEditingCategory(null);
      await onChanged();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Unable to save category. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (category: IngredientCategory) => {
    setTogglingId(category.id);
    setFeedback(null);
    try {
      const nextActive = !category.isActive;
      await updateIngredientCategoryRequest(category.id, { isActive: nextActive });
      setConfirmToggle(null);
      setFeedback({
        type: 'success',
        message: `Category "${category.name}" ${nextActive ? 'reactivated' : 'deactivated'}.`,
      });
      await onChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update category status.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="category-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting && togglingId === null) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting && togglingId === null) onClose();
      }}
      className="m-auto w-[min(42rem,95vw)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Tags className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="category-modal-title" className="text-base font-semibold text-slate-900">
              Manage Categories
            </h2>
            <p className="text-xs text-slate-500">
              Organise ingredients into standardised groups.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting || togglingId !== null}
          aria-label="Close modal"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5">
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <span className="flex items-center gap-1.5">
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
              className="font-medium underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {confirmToggle && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="text-xs text-amber-900">
                <p className="font-semibold">
                  {confirmToggle.isActive ? 'Deactivate' : 'Reactivate'} "{confirmToggle.name}"?
                </p>
                <p className="mt-0.5 text-amber-800">
                  {confirmToggle.isActive
                    ? 'Existing ingredients keep their category, but new ingredients cannot be assigned to an inactive category.'
                    : 'Reactivating allows new ingredients to be assigned to this category again.'}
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
                  onClick={() => void handleToggleActive(confirmToggle)}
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
          </div>
        )}

        {formOpen ? (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingCategory ? `Edit Category (${editingCategory.code})` : 'New Category'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingCategory(null);
                  setFormError(null);
                }}
                disabled={submitting}
                className="text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Cancel
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="category-code"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Code *
                </label>
                <input
                  id="category-code"
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setFieldErrors((p) => ({ ...p, code: '' }));
                  }}
                  placeholder="BEVERAGES"
                  disabled={submitting}
                  className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm uppercase text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                {fieldErrors.code && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.code}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="category-name"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Name *
                </label>
                <input
                  id="category-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setFieldErrors((p) => ({ ...p, name: '' }));
                  }}
                  placeholder="Beverages"
                  disabled={submitting}
                  className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="category-sort"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Sort Order
                </label>
                <input
                  id="category-sort"
                  type="number"
                  min={0}
                  max={9999}
                  step={1}
                  value={sortOrder}
                  onChange={(e) => {
                    setSortOrder(e.target.value);
                    setFieldErrors((p) => ({ ...p, sortOrder: '' }));
                  }}
                  disabled={submitting}
                  className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                {fieldErrors.sortOrder && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.sortOrder}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="category-description"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Description
              </label>
              <input
                id="category-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                disabled={submitting}
                className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:bg-sky-400"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {editingCategory ? 'Save Category' : 'Create Category'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Category
            </button>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[30rem] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3.5 py-2.5">Code</th>
                <th className="px-3.5 py-2.5">Name</th>
                <th className="px-3.5 py-2.5 text-right">Items</th>
                <th className="px-3.5 py-2.5 text-right">Order</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No categories defined yet.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-slate-700">
                      {cat.code}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <p className="font-medium text-slate-900">{cat.name}</p>
                      {cat.description && (
                        <p className="max-w-48 truncate text-[11px] text-slate-500">
                          {cat.description}
                        </p>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                      {cat.ingredientCount}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-500">
                      {cat.sortOrder}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Badge variant={cat.isActive ? 'success' : 'neutral'}>
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          aria-label={`Edit ${cat.name}`}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmToggle(cat)}
                          aria-label={`${cat.isActive ? 'Deactivate' : 'Reactivate'} ${cat.name}`}
                          className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium ${
                            cat.isActive
                              ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          <Power className="h-3 w-3" aria-hidden="true" />
                          {cat.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 px-6 py-3.5">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting || togglingId !== null}
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Done
        </button>
      </div>
    </dialog>
  );
}
