import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Info, Loader2, X } from 'lucide-react';
import { ApiError } from '../../services/api';
import type { Ingredient } from '../../types/ingredient';
import type {
  CreateWastePayload,
  FoodWasteEvent,
  UpdateWastePayload,
  WasteReason,
} from '../../types/waste';

interface OutletOption {
  id: string;
  code: string;
  name: string;
}

interface WasteFormModalProps {
  open: boolean;
  event: FoodWasteEvent | null;
  outlets: OutletOption[];
  ingredients: Ingredient[];
  reasons: WasteReason[];
  defaultOutletId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSubmit: (payload: CreateWastePayload | UpdateWastePayload) => Promise<void>;
}

const POSITIVE_QTY_PATTERN = /^\d+(?:\.\d{1,3})?$/;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function WasteFormModal({
  open,
  event,
  outlets,
  ingredients,
  reasons,
  defaultOutletId,
  defaultDate,
  onClose,
  onSubmit,
}: WasteFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isEditing = Boolean(event);

  const [wasteDate, setWasteDate] = useState(getTodayIso());
  const [outletId, setOutletId] = useState('');
  const [ingredientId, setIngredientId] = useState('');
  const [wasteReasonId, setWasteReasonId] = useState('');
  const [wastedQty, setWastedQty] = useState('');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeIngredients = ingredients.filter((i) => i.isActive);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (event) {
        setWasteDate(event.wasteDate);
        setOutletId(event.outletId);
        setIngredientId(event.ingredientId);
        setWasteReasonId(event.wasteReasonId);
        setWastedQty(event.wastedQty);
        setNotes(event.notes ?? '');
      } else {
        setWasteDate(defaultDate || getTodayIso());
        setOutletId(defaultOutletId || outlets[0]?.id || '');
        setIngredientId(activeIngredients[0]?.id || '');
        setWasteReasonId(reasons[0]?.id || '');
        setWastedQty('');
        setNotes('');
      }
      setFieldErrors({});
      setFormError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event]);

  const selectedIngredient = ingredients.find((i) => i.id === ingredientId);
  const displayUnit = event?.unitSnapshot ?? selectedIngredient?.baseUnit ?? '';
  const unitCostNum = Number(event?.unitCostSnapshot ?? selectedIngredient?.currentUnitCost ?? 0);
  const qtyNum = POSITIVE_QTY_PATTERN.test(wastedQty.trim()) ? Number(wastedQty.trim()) : 0;
  const estCost = qtyNum * unitCostNum;

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!isEditing) {
      if (!wasteDate) errors.wasteDate = 'Waste date is required.';
      if (!outletId) errors.outletId = 'Please select an outlet.';
      if (!ingredientId) errors.ingredientId = 'Please select an ingredient.';
    }
    if (!wasteReasonId) errors.wasteReasonId = 'Please select a waste reason.';

    const trimmedQty = wastedQty.trim();
    if (!trimmedQty || !POSITIVE_QTY_PATTERN.test(trimmedQty)) {
      errors.wastedQty = 'Enter a valid positive quantity (up to 3 decimals).';
    } else if (Number(trimmedQty) <= 0) {
      errors.wastedQty = 'Waste quantity must be greater than zero.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (isEditing) {
        await onSubmit({
          wasteReasonId,
          wastedQty: wastedQty.trim(),
          notes: notes.trim() || null,
        });
      } else {
        await onSubmit({
          wasteDate,
          outletId,
          ingredientId,
          wasteReasonId,
          wastedQty: wastedQty.trim(),
          notes: notes.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Unable to save food waste event. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="waste-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting) onClose();
      }}
      className="m-auto w-[min(36rem,95vw)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div>
          <h2 id="waste-modal-title" className="text-base font-semibold text-slate-900">
            {isEditing ? `Edit Waste Event (${event?.wasteCode})` : 'Log Food Waste'}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? `${event?.outlet.code} · ${event?.ingredient.name} · ${event?.wasteDate}`
              : 'Record a waste incident with reason and automatic INR cost snapshot.'}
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

        {!isEditing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="waste-date" className="mb-1 block text-xs font-medium text-slate-700">
                Waste Date *
              </label>
              <input
                id="waste-date"
                type="date"
                value={wasteDate}
                onChange={(e) => {
                  setWasteDate(e.target.value);
                  setFieldErrors((p) => ({ ...p, wasteDate: '' }));
                }}
                disabled={submitting}
                className="block h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              {fieldErrors.wasteDate && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.wasteDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="waste-outlet"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Outlet *
              </label>
              <select
                id="waste-outlet"
                value={outletId}
                onChange={(e) => {
                  setOutletId(e.target.value);
                  setFieldErrors((p) => ({ ...p, outletId: '' }));
                }}
                disabled={submitting}
                className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="">Select outlet…</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} · {o.name}
                  </option>
                ))}
              </select>
              {fieldErrors.outletId && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.outletId}</p>
              )}
            </div>
          </div>
        )}

        {!isEditing && (
          <div>
            <label
              htmlFor="waste-ingredient"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Ingredient *
            </label>
            <select
              id="waste-ingredient"
              value={ingredientId}
              onChange={(e) => {
                setIngredientId(e.target.value);
                setFieldErrors((p) => ({ ...p, ingredientId: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="">Select ingredient…</option>
              {activeIngredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} · {i.name} ({i.baseUnit})
                </option>
              ))}
            </select>
            {fieldErrors.ingredientId && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.ingredientId}</p>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="waste-reason" className="mb-1 block text-xs font-medium text-slate-700">
              Waste Reason *
            </label>
            <select
              id="waste-reason"
              value={wasteReasonId}
              onChange={(e) => {
                setWasteReasonId(e.target.value);
                setFieldErrors((p) => ({ ...p, wasteReasonId: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="">Select reason…</option>
              {reasons.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            {fieldErrors.wasteReasonId && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.wasteReasonId}</p>
            )}
          </div>

          <div>
            <label htmlFor="waste-qty" className="mb-1 block text-xs font-medium text-slate-700">
              Wasted Qty {displayUnit ? `(${displayUnit})` : ''} *
            </label>
            <input
              id="waste-qty"
              type="text"
              inputMode="decimal"
              value={wastedQty}
              onChange={(e) => {
                setWastedQty(e.target.value);
                setFieldErrors((p) => ({ ...p, wastedQty: '' }));
              }}
              placeholder="0.500"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.wastedQty && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.wastedQty}</p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
          <div className="flex-1">
            <span>
              Estimated cost:{' '}
              <strong className="tabular-nums">
                {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
                  estCost,
                )}
              </strong>{' '}
              (at ₹{unitCostNum.toFixed(2)}/{displayUnit || 'unit'}).
            </span>
            <p className="mt-0.5 text-[11px] text-sky-800">
              Waste is reconciled against daily usage and does not deduct stock a second time.
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="waste-notes" className="mb-1 block text-xs font-medium text-slate-700">
            Notes
          </label>
          <textarea
            id="waste-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional details about the incident…"
            disabled={submitting}
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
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
            disabled={submitting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700 disabled:bg-sky-400"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isEditing ? 'Save Changes' : 'Log Waste'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
