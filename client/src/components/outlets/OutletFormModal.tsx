import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { ApiError } from '../../services/api';
import type { CreateOutletPayload, Outlet, UpdateOutletPayload } from '../../types/outlet';

interface OutletFormModalProps {
  open: boolean;
  outlet: Outlet | null;
  onClose: () => void;
  onSubmit: (payload: CreateOutletPayload | UpdateOutletPayload) => Promise<void>;
}

const CODE_PATTERN = /^[A-Za-z0-9-]+$/;

export function OutletFormModal({ open, outlet, onClose, onSubmit }: OutletFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isEditing = Boolean(outlet);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [cityZone, setCityZone] = useState('');
  const [managerName, setManagerName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [address, setAddress] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setCode(outlet?.code ?? '');
      setName(outlet?.name ?? '');
      setCityZone(outlet?.cityZone ?? '');
      setManagerName(outlet?.managerName ?? '');
      setContactInfo(outlet?.contactInfo ?? '');
      setAddress(outlet?.address ?? '');
      setTimezone(outlet?.timezone ?? 'Asia/Kolkata');
      setFieldErrors({});
      setFormError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, outlet]);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      errors.code = 'Outlet code is required.';
    } else if (trimmedCode.length < 2 || trimmedCode.length > 20 || !CODE_PATTERN.test(trimmedCode)) {
      errors.code = 'Use 2–20 letters, numbers, or hyphens.';
    }

    if (name.trim().length < 2) {
      errors.name = 'Outlet name must be at least 2 characters.';
    }

    if (cityZone.trim().length < 2) {
      errors.cityZone = 'City / Zone must be at least 2 characters.';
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
      await onSubmit({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        cityZone: cityZone.trim(),
        managerName: managerName.trim() || null,
        contactInfo: contactInfo.trim() || null,
        address: address.trim() || null,
        timezone: timezone.trim() || 'Asia/Kolkata',
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to save outlet. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="outlet-modal-title"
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
          <h2 id="outlet-modal-title" className="text-base font-semibold text-slate-900">
            {isEditing ? `Edit Outlet (${outlet?.code})` : 'Add New Outlet'}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? 'Update cloud-kitchen outlet details.'
              : 'Register a new cloud-kitchen outlet in StockFlow.'}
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
            <label htmlFor="outlet-code" className="mb-1 block text-xs font-medium text-slate-700">
              Outlet Code *
            </label>
            <input
              id="outlet-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setFieldErrors((p) => ({ ...p, code: '' }));
              }}
              placeholder="OUT-13"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm uppercase text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.code && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.code}</p>
            )}
          </div>

          <div>
            <label htmlFor="outlet-zone" className="mb-1 block text-xs font-medium text-slate-700">
              City / Zone *
            </label>
            <input
              id="outlet-zone"
              type="text"
              value={cityZone}
              onChange={(e) => {
                setCityZone(e.target.value);
                setFieldErrors((p) => ({ ...p, cityZone: '' }));
              }}
              placeholder="Central Bengaluru"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.cityZone && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.cityZone}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="outlet-name" className="mb-1 block text-xs font-medium text-slate-700">
            Outlet Name *
          </label>
          <input
            id="outlet-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFieldErrors((p) => ({ ...p, name: '' }));
            }}
            placeholder="CK-13 Indiranagar Hub"
            disabled={submitting}
            className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
          {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="outlet-manager"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Manager Name
            </label>
            <input
              id="outlet-manager"
              type="text"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              placeholder="Optional"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="outlet-contact"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Contact Info
            </label>
            <input
              id="outlet-contact"
              type="text"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="+91-90000-00000"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="outlet-address"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Address
            </label>
            <input
              id="outlet-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street / landmark (optional)"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="outlet-timezone"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Timezone
            </label>
            <input
              id="outlet-timezone"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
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
            disabled={submitting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700 disabled:bg-sky-400"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isEditing ? 'Save Changes' : 'Create Outlet'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
