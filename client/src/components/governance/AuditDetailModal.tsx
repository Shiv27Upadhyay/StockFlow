import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { AuditLogEntry } from '../../types/governance';
import { Badge } from '../ui/Badge';

interface AuditDetailModalProps {
  entry: AuditLogEntry | null;
  onClose: () => void;
}

export function AuditDetailModal({ entry, onClose }: AuditDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (entry) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [entry]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="audit-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(46rem,95vw)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50"
    >
      {entry && (
        <>
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <h2 id="audit-detail-title" className="text-base font-semibold text-slate-900">
                Audit Entry Details
              </h2>
              <Badge variant="info">{entry.action}</Badge>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5 text-xs">
            <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Timestamp</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                  {new Date(entry.createdAt).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Actor</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {entry.actor ? `${entry.actor.fullName} (${entry.actor.email})` : 'System'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Entity</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {entry.entityType}
                  {entry.entityId && (
                    <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                      {entry.entityId}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Outlet</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {entry.outlet ? `${entry.outlet.code} · ${entry.outlet.name}` : 'Global'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">IP Address</dt>
                <dd className="mt-0.5 font-mono text-slate-700">{entry.ipAddress ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">User Agent</dt>
                <dd className="mt-0.5 truncate text-slate-700" title={entry.userAgent ?? ''}>
                  {entry.userAgent ?? '—'}
                </dd>
              </div>
            </dl>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Before (Old Values)
                </h3>
                <pre className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                  {entry.oldValues ? JSON.stringify(entry.oldValues, null, 2) : 'None'}
                </pre>
              </div>
              <div>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  After (New Values)
                </h3>
                <pre className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-emerald-200">
                  {entry.newValues ? JSON.stringify(entry.newValues, null, 2) : 'None'}
                </pre>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
