import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { ApiError } from '../../services/api';
import type {
  CreateUserPayload,
  ManagedUser,
  RoleOption,
  UpdateUserPayload,
} from '../../types/governance';
import type { Outlet } from '../../types/outlet';

interface UserFormModalProps {
  open: boolean;
  user: ManagedUser | null;
  roles: RoleOption[];
  outlets: Array<Pick<Outlet, 'id' | 'code' | 'name'>>;
  onClose: () => void;
  onSubmit: (payload: CreateUserPayload | UpdateUserPayload) => Promise<void>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function UserFormModal({
  open,
  user,
  roles,
  outlets,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isEditing = Boolean(user);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [primaryOutletId, setPrimaryOutletId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setFullName(user?.fullName ?? '');
      setEmail(user?.email ?? '');
      setPassword('');
      setEmployeeCode(user?.employeeCode ?? '');
      setPhone(user?.phone ?? '');
      setRoleId(user?.roleId ?? roles.find((r) => r.code !== 'CENTRAL_ADMIN')?.id ?? roles[0]?.id ?? '');
      const ids = user?.outlets.map((o) => o.id) ?? [];
      setSelectedOutletIds(ids);
      setPrimaryOutletId(user?.outlets.find((o) => o.isPrimary)?.id ?? ids[0] ?? null);
      setFieldErrors({});
      setFormError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, user, roles]);

  const toggleOutlet = (outletId: string) => {
    setSelectedOutletIds((prev) => {
      if (prev.includes(outletId)) {
        const next = prev.filter((id) => id !== outletId);
        if (primaryOutletId === outletId) {
          setPrimaryOutletId(next[0] ?? null);
        }
        return next;
      }
      const next = [...prev, outletId];
      if (!primaryOutletId) setPrimaryOutletId(outletId);
      return next;
    });
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) errors.fullName = 'Full name must be at least 2 characters.';
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (!isEditing && password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (!roleId) errors.roleId = 'Please select a role.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const common = {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        employeeCode: employeeCode.trim() || null,
        phone: phone.trim() || null,
        roleId,
        outletIds: selectedOutletIds,
        primaryOutletId:
          primaryOutletId && selectedOutletIds.includes(primaryOutletId)
            ? primaryOutletId
            : (selectedOutletIds[0] ?? null),
      };
      if (isEditing) {
        await onSubmit(common);
      } else {
        await onSubmit({ ...common, password });
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save user.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedRole = roles.find((r) => r.id === roleId);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="user-modal-title"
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
          <h2 id="user-modal-title" className="text-base font-semibold text-slate-900">
            {isEditing ? `Edit User (${user?.fullName})` : 'Create User'}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? 'Update profile details, role, and outlet assignments.'
              : 'Provision a new StockFlow user account.'}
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

      <form onSubmit={handleSubmit} noValidate className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5">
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
            <label htmlFor="usr-name" className="mb-1 block text-xs font-medium text-slate-700">
              Full Name *
            </label>
            <input
              id="usr-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setFieldErrors((p) => ({ ...p, fullName: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.fullName && <p className="mt-1 text-xs text-rose-600">{fieldErrors.fullName}</p>}
          </div>

          <div>
            <label htmlFor="usr-email" className="mb-1 block text-xs font-medium text-slate-700">
              Email *
            </label>
            <input
              id="usr-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldErrors((p) => ({ ...p, email: '' }));
              }}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="usr-role" className="mb-1 block text-xs font-medium text-slate-700">
              Role *
            </label>
            <select
              id="usr-role"
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            {fieldErrors.roleId && <p className="mt-1 text-xs text-rose-600">{fieldErrors.roleId}</p>}
          </div>

          <div>
            <label htmlFor="usr-code" className="mb-1 block text-xs font-medium text-slate-700">
              Employee Code
            </label>
            <input
              id="usr-code"
              type="text"
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
              placeholder="EMP-002"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm uppercase focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label htmlFor="usr-phone" className="mb-1 block text-xs font-medium text-slate-700">
              Phone
            </label>
            <input
              id="usr-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        {!isEditing && (
          <div>
            <label htmlFor="usr-password" className="mb-1 block text-xs font-medium text-slate-700">
              Initial Password *
            </label>
            <input
              id="usr-password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setFieldErrors((p) => ({ ...p, password: '' }));
              }}
              placeholder="Minimum 8 characters"
              disabled={submitting}
              className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {fieldErrors.password && <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>}
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-700">
            Assigned Outlets{' '}
            {selectedRole?.isGlobalScope && (
              <span className="font-normal text-slate-500">(optional for Central Admin)</span>
            )}
          </p>
          <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            {outlets.length === 0 ? (
              <p className="text-xs text-slate-500">No outlets available.</p>
            ) : (
              outlets.map((o) => {
                const checked = selectedOutletIds.includes(o.id);
                return (
                  <div key={o.id} className="flex items-center justify-between gap-2 text-xs">
                    <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOutlet(o.id)}
                        disabled={submitting}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                      />
                      <span className="font-mono text-[11px] font-semibold text-slate-600">
                        {o.code}
                      </span>
                      <span>{o.name}</span>
                    </label>
                    {checked && (
                      <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-500">
                        <input
                          type="radio"
                          name="primary-outlet"
                          checked={primaryOutletId === o.id}
                          onChange={() => setPrimaryOutletId(o.id)}
                          disabled={submitting}
                        />
                        Primary
                      </label>
                    )}
                  </div>
                );
              })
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
            disabled={submitting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700 disabled:bg-sky-400"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isEditing ? 'Save Changes' : 'Create User'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
