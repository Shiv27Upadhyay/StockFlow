import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Info, Loader2, X } from 'lucide-react';
import { ApiError, fetchInventoryCarryover } from '../../services/api';
import type { Ingredient } from '../../types/ingredient';
import type {
  CreateInventoryPayload,
  DailyInventoryLog,
  InventoryCarryover,
  UpdateInventoryPayload,
} from '../../types/inventory';
import { Badge } from '../ui/Badge';

interface OutletOption {
  id: string;
  code: string;
  name: string;
}

interface InventoryFormModalProps {
  open: boolean;
  log: DailyInventoryLog | null;
  outlets: OutletOption[];
  ingredients: Ingredient[];
  defaultOutletId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSubmit: (payload: CreateInventoryPayload | UpdateInventoryPayload) => Promise<void>;
}

const QTY_PATTERN = /^\d+(?:\.\d{1,3})?$/;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function InventoryFormModal({
  open,
  log,
  outlets,
  ingredients,
  defaultOutletId,
  defaultDate,
  onClose,
  onSubmit,
}: InventoryFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isEditing = Boolean(log);

  const [logDate, setLogDate] = useState(getTodayIso());
  const [outletId, setOutletId] = useState('');
  const [ingredientId, setIngredientId] = useState('');
  const [openingStock, setOpeningStock] = useState('0.000');
  const [receivedQty, setReceivedQty] = useState('0.000');
  const [closingStock, setClosingStock] = useState('0.000');
  const [notes, setNotes] = useState('');

  const [carryover, setCarryover] = useState<InventoryCarryover | null>(null);
  const [carryoverLoading, setCarryoverLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeIngredients = ingredients.filter((i) => i.isActive);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (log) {
        setLogDate(log.logDate);
        setOutletId(log.outletId);
        setIngredientId(log.ingredientId);
        setOpeningStock(log.openingStock);
        setReceivedQty(log.receivedQty);
        setClosingStock(log.closingStock);
        setNotes(log.notes ?? '');
        setCarryover(null);
      } else {
        setLogDate(defaultDate || getTodayIso());
        setOutletId(defaultOutletId || outlets[0]?.id || '');
        setIngredientId(activeIngredients[0]?.id || '');
        setOpeningStock('0.000');
        setReceivedQty('0.000');
        setClosingStock('0.000');
        setNotes('');
        setCarryover(null);
      }
      setFieldErrors({});
      setFormError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, log]);

  // Auto-load carryover data when creating and (outletId, ingredientId, logDate) change
  useEffect(() => {
    if (!open || isEditing || !outletId || !ingredientId || !logDate) {
      return;
    }

    const controller = new AbortController();
    setCarryoverLoading(true);
    fetchInventoryCarryover(outletId, ingredientId, logDate, controller.signal)
      .then((res) => {
        setCarryover(res.data);
        setOpeningStock(res.data.suggestedOpeningStock);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setCarryover(null);
      })
      .finally(() => {
        setCarryoverLoading(false);
      });

    return () => controller.abort();
  }, [open, isEditing, outletId, ingredientId, logDate]);

  const selectedIngredient = ingredients.find((i) => i.id === ingredientId);
  const displayUnit = log?.unitSnapshot ?? carryover?.baseUnit ?? selectedIngredient?.baseUnit ?? '';
  const reorderLevel = Number(
    log?.reorderLevelSnapshot ??
      carryover?.effectiveReorderLevel ??
      selectedIngredient?.defaultReorderLevel ??
      0,
  );
  const wasteQty = Number(log?.wasteQty ?? carryover?.pendingWasteQty ?? 0);

  const openingNum = QTY_PATTERN.test(openingStock.trim()) ? Number(openingStock.trim()) : 0;
  const receivedNum = QTY_PATTERN.test(receivedQty.trim()) ? Number(receivedQty.trim()) : 0;
  const closingNum = QTY_PATTERN.test(closingStock.trim()) ? Number(closingStock.trim()) : 0;
  const transferAdjustmentNet = log
    ? Number(log.transferInQty) - Number(log.transferOutQty) + Number(log.adjustmentQty)
    : 0;
  const totalAvailable = openingNum + receivedNum + transferAdjustmentNet;
  const totalUsed = totalAvailable - closingNum;
  const normalConsumption = totalUsed - wasteQty;

  const previewStatus =
    closingNum > totalAvailable
      ? { label: 'Closing > Available', variant: 'danger' as const }
      : normalConsumption < 0
        ? { label: 'Waste > Used', variant: 'warning' as const }
        : closingNum <= reorderLevel
          ? { label: 'Low Stock', variant: 'warning' as const }
          : { label: 'OK', variant: 'success' as const };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!isEditing) {
      if (!logDate) errors.logDate = 'Date is required.';
      if (!outletId) errors.outletId = 'Please select an outlet.';
      if (!ingredientId) errors.ingredientId = 'Please select an ingredient.';
      if (carryover?.hasExistingLog) {
        errors.logDate = `Log ${carryover.existingRecordCode} already exists for this selection.`;
      }
    }

    if (!QTY_PATTERN.test(openingStock.trim())) {
      errors.openingStock = 'Enter a non-negative quantity (up to 3 decimals).';
    }
    if (!QTY_PATTERN.test(receivedQty.trim())) {
      errors.receivedQty = 'Enter a non-negative quantity (up to 3 decimals).';
    }
    if (!QTY_PATTERN.test(closingStock.trim())) {
      errors.closingStock = 'Enter a non-negative quantity (up to 3 decimals).';
    }

    if (
      !errors.openingStock &&
      !errors.receivedQty &&
      !errors.closingStock &&
      closingNum > totalAvailable
    ) {
      errors.closingStock = `Closing stock cannot exceed total available (${totalAvailable.toFixed(3)}).`;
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
      if (isEditing) {
        await onSubmit({
          openingStock: openingStock.trim(),
          receivedQty: receivedQty.trim(),
          closingStock: closingStock.trim(),
          notes: notes.trim() || null,
        });
      } else {
        await onSubmit({
          logDate,
          outletId,
          ingredientId,
          openingStock: openingStock.trim(),
          receivedQty: receivedQty.trim(),
          closingStock: closingStock.trim(),
          notes: notes.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save daily inventory log. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="inventory-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting) onClose();
      }}
      className="m-auto w-[min(38rem,95vw)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div>
          <h2 id="inventory-modal-title" className="text-base font-semibold text-slate-900">
            {isEditing ? `Edit Daily Log (${log?.recordCode})` : 'Record Daily Inventory'}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? `${log?.outlet.code} · ${log?.ingredient.name} · ${log?.logDate} (Rev #${log?.revision})`
              : 'Enter opening stock, received quantity, and physical closing count.'}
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
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="inv-date"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Date *
              </label>
              <input
                id="inv-date"
                type="date"
                value={logDate}
                onChange={(e) => {
                  setLogDate(e.target.value);
                  setFieldErrors((p) => ({ ...p, logDate: '' }));
                }}
                disabled={submitting}
                className="block h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              {fieldErrors.logDate && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.logDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="inv-outlet"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Outlet *
              </label>
              <select
                id="inv-outlet"
                value={outletId}
                onChange={(e) => {
                  setOutletId(e.target.value);
                  setFieldErrors((p) => ({ ...p, outletId: '', logDate: '' }));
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

            <div>
              <label
                htmlFor="inv-ingredient"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Ingredient *
              </label>
              <select
                id="inv-ingredient"
                value={ingredientId}
                onChange={(e) => {
                  setIngredientId(e.target.value);
                  setFieldErrors((p) => ({ ...p, ingredientId: '', logDate: '' }));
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
          </div>
        )}

        {/* Carryover info banner */}
        {!isEditing && carryoverLoading && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" aria-hidden="true" />
            Checking previous closing stock and reorder level…
          </div>
        )}
        {!isEditing && !carryoverLoading && carryover && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              carryover.hasExistingLog
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-sky-200 bg-sky-50 text-sky-900'
            }`}
          >
            {carryover.hasExistingLog ? (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
            )}
            <div className="flex-1">
              {carryover.hasExistingLog ? (
                <span>
                  A log (<strong>{carryover.existingRecordCode}</strong>) already exists for this
                  outlet, ingredient, and date. Edit the existing record instead.
                </span>
              ) : (
                <span>
                  On-hand: <strong>{carryover.currentOnHandQty} {carryover.baseUnit}</strong>
                  {carryover.previousLogDate && (
                    <>
                      {' '}
                      · Prev closing ({carryover.previousLogDate}):{' '}
                      <strong>{carryover.previousClosingStock}</strong>
                    </>
                  )}{' '}
                  · Reorder: <strong>{carryover.effectiveReorderLevel} {carryover.baseUnit}</strong>
                  {Number(carryover.pendingWasteQty) > 0 && (
                    <>
                      {' '}
                      · Logged waste today: <strong>{carryover.pendingWasteQty}</strong>
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="inv-opening"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Opening Stock {displayUnit ? `(${displayUnit})` : ''} *
            </label>
            <input
              id="inv-opening"
              type="text"
              inputMode="decimal"
              value={openingStock}
              onChange={(e) => {
                setOpeningStock(e.target.value);
                setFieldErrors((p) => ({ ...p, openingStock: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.openingStock && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.openingStock}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="inv-received"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Received Qty {displayUnit ? `(${displayUnit})` : ''}
            </label>
            <input
              id="inv-received"
              type="text"
              inputMode="decimal"
              value={receivedQty}
              onChange={(e) => {
                setReceivedQty(e.target.value);
                setFieldErrors((p) => ({ ...p, receivedQty: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.receivedQty && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.receivedQty}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="inv-closing"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Closing Stock {displayUnit ? `(${displayUnit})` : ''} *
            </label>
            <input
              id="inv-closing"
              type="text"
              inputMode="decimal"
              value={closingStock}
              onChange={(e) => {
                setClosingStock(e.target.value);
                setFieldErrors((p) => ({ ...p, closingStock: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.closingStock && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.closingStock}</p>
            )}
          </div>
        </div>

        {/* Live Calculation Summary */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Live Calculation Preview
            </span>
            <Badge variant={previewStatus.variant}>{previewStatus.label}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-slate-500">Total Available</p>
              <p className="mt-0.5 font-semibold tabular-nums text-slate-900">
                {totalAvailable.toFixed(3)} {displayUnit}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Total Used</p>
              <p
                className={`mt-0.5 font-semibold tabular-nums ${
                  totalUsed < 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {totalUsed.toFixed(3)} {displayUnit}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Waste Logged</p>
              <p className="mt-0.5 font-semibold tabular-nums text-slate-700">
                {wasteQty.toFixed(3)} {displayUnit}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Normal Usage</p>
              <p
                className={`mt-0.5 font-semibold tabular-nums ${
                  normalConsumption < 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {normalConsumption.toFixed(3)} {displayUnit}
              </p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Waste is included inside Total Used and is never double-deducted from stock balances.
          </p>
        </div>

        <div>
          <label htmlFor="inv-notes" className="mb-1 block text-xs font-medium text-slate-700">
            Notes
          </label>
          <textarea
            id="inv-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional count remarks or restock notes…"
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
            disabled={submitting || (!isEditing && Boolean(carryover?.hasExistingLog))}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700 disabled:bg-sky-400"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isEditing ? 'Save Changes' : 'Save Daily Log'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
