import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { ApiError } from '../../services/api';
import {
  MEASUREMENT_UNITS,
  type CreateIngredientPayload,
  type Ingredient,
  type IngredientCategory,
  type MeasurementUnit,
  type UpdateIngredientPayload,
} from '../../types/ingredient';

interface IngredientFormModalProps {
  open: boolean;
  ingredient: Ingredient | null;
  categories: IngredientCategory[];
  onClose: () => void;
  onSubmit: (payload: CreateIngredientPayload | UpdateIngredientPayload) => Promise<void>;
}

const CODE_PATTERN = /^[A-Za-z0-9-]+$/;
const MONEY_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const QTY_PATTERN = /^\d+(?:\.\d{1,3})?$/;

export function IngredientFormModal({
  open,
  ingredient,
  categories,
  onClose,
  onSubmit,
}: IngredientFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isEditing = Boolean(ingredient);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [baseUnit, setBaseUnit] = useState<MeasurementUnit>('KG');
  const [currentUnitCost, setCurrentUnitCost] = useState('0.00');
  const [defaultReorderLevel, setDefaultReorderLevel] = useState('0.000');
  const [shelfLifeDays, setShelfLifeDays] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Include active categories, plus the ingredient's current category if it is inactive during edit.
  const selectableCategories = categories.filter(
    (cat) => cat.isActive || (ingredient && cat.id === ingredient.categoryId),
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setCode(ingredient?.code ?? '');
      setName(ingredient?.name ?? '');
      const defaultCategory =
        ingredient?.categoryId ?? categories.find((cat) => cat.isActive)?.id ?? '';
      setCategoryId(defaultCategory);
      setBaseUnit(ingredient?.baseUnit ?? 'KG');
      setCurrentUnitCost(ingredient?.currentUnitCost ?? '0.00');
      setDefaultReorderLevel(ingredient?.defaultReorderLevel ?? '0.000');
      setShelfLifeDays(
        ingredient?.shelfLifeDays !== null && ingredient?.shelfLifeDays !== undefined
          ? String(ingredient.shelfLifeDays)
          : '',
      );
      setFieldErrors({});
      setFormError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, ingredient, categories]);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      errors.code = 'Ingredient code is required.';
    } else if (trimmedCode.length < 2 || trimmedCode.length > 24 || !CODE_PATTERN.test(trimmedCode)) {
      errors.code = 'Use 2–24 letters, numbers, or hyphens.';
    }

    if (name.trim().length < 2) {
      errors.name = 'Ingredient name must be at least 2 characters.';
    } else if (name.trim().length > 140) {
      errors.name = 'Ingredient name cannot exceed 140 characters.';
    }

    if (!categoryId) {
      errors.categoryId = 'Please select a category.';
    }

    const trimmedCost = currentUnitCost.trim();
    if (!MONEY_PATTERN.test(trimmedCost)) {
      errors.currentUnitCost = 'Enter a non-negative amount with up to 2 decimal places.';
    }

    const trimmedReorder = defaultReorderLevel.trim();
    if (!QTY_PATTERN.test(trimmedReorder)) {
      errors.defaultReorderLevel = 'Enter a non-negative quantity with up to 3 decimal places.';
    }

    const trimmedShelfLife = shelfLifeDays.trim();
    if (trimmedShelfLife !== '') {
      const parsed = Number(trimmedShelfLife);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 3650) {
        errors.shelfLifeDays = 'Shelf life must be a whole number between 1 and 3650 days.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const trimmedShelfLife = shelfLifeDays.trim();
      await onSubmit({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        categoryId,
        baseUnit,
        currentUnitCost: currentUnitCost.trim(),
        defaultReorderLevel: defaultReorderLevel.trim(),
        shelfLifeDays: trimmedShelfLife === '' ? null : Number(trimmedShelfLife),
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to save ingredient. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="ingredient-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting) onClose();
      }}
      className="m-auto w-[min(34rem,94vw)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div>
          <h2 id="ingredient-modal-title" className="text-base font-semibold text-slate-900">
            {isEditing ? `Edit Ingredient (${ingredient?.code})` : 'Add New Ingredient'}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? 'Update ingredient catalogue details, unit cost, and defaults.'
              : 'Register a standardised ingredient for use across all outlets.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close modal"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="ingredient-code"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Ingredient Code *
            </label>
            <input
              id="ingredient-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setFieldErrors((p) => ({ ...p, code: '' }));
              }}
              placeholder="ING-013"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm uppercase text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.code && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.code}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="ingredient-unit"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Base Unit *
            </label>
            <select
              id="ingredient-unit"
              value={baseUnit}
              onChange={(e) => setBaseUnit(e.target.value as MeasurementUnit)}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              {MEASUREMENT_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="ingredient-name"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Ingredient Name *
          </label>
          <input
            id="ingredient-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFieldErrors((p) => ({ ...p, name: '' }));
            }}
            placeholder="Garlic Paste"
            disabled={submitting}
            className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
          {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
        </div>

        <div>
          <label
            htmlFor="ingredient-category"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Category *
          </label>
          <select
            id="ingredient-category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setFieldErrors((p) => ({ ...p, categoryId: '' }));
            }}
            disabled={submitting}
            className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="">Select a category…</option>
            {selectableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
                {!cat.isActive ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
          {fieldErrors.categoryId && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.categoryId}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="ingredient-cost"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Unit Cost (INR)
            </label>
            <input
              id="ingredient-cost"
              type="text"
              inputMode="decimal"
              value={currentUnitCost}
              onChange={(e) => {
                setCurrentUnitCost(e.target.value);
                setFieldErrors((p) => ({ ...p, currentUnitCost: '' }));
              }}
              placeholder="0.00"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.currentUnitCost && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.currentUnitCost}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="ingredient-reorder"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Reorder Level
            </label>
            <input
              id="ingredient-reorder"
              type="text"
              inputMode="decimal"
              value={defaultReorderLevel}
              onChange={(e) => {
                setDefaultReorderLevel(e.target.value);
                setFieldErrors((p) => ({ ...p, defaultReorderLevel: '' }));
              }}
              placeholder="0.000"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.defaultReorderLevel && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.defaultReorderLevel}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="ingredient-shelf-life"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Shelf Life (days)
            </label>
            <input
              id="ingredient-shelf-life"
              type="number"
              min={1}
              max={3650}
              step={1}
              value={shelfLifeDays}
              onChange={(e) => {
                setShelfLifeDays(e.target.value);
                setFieldErrors((p) => ({ ...p, shelfLifeDays: '' }));
              }}
              placeholder="Optional"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.shelfLifeDays && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.shelfLifeDays}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || selectableCategories.length === 0}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700 disabled:bg-sky-400"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isEditing ? 'Save Changes' : 'Create Ingredient'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
