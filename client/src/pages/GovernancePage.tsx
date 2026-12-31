import { useState } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import { AuditLogsPanel } from '../components/governance/AuditLogsPanel';
import { UserManagementPanel } from '../components/governance/UserManagementPanel';
import { useAuth } from '../hooks/useAuth';

export function GovernancePage() {
  const { hasRole, hasPermission } = useAuth();
  const canReadAudit = hasPermission('audit:read');
  const canManageUsers = hasRole('CENTRAL_ADMIN') && hasPermission('users:manage');

  const [tab, setTab] = useState<'audit' | 'users'>(canReadAudit ? 'audit' : 'users');

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Audit &amp; User Access
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Immutable audit trail and role-based user access administration.
          </p>
        </div>

        {canReadAudit && canManageUsers && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                tab === 'audit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Audit Logs
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                tab === 'users'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Users &amp; Access
            </button>
          </div>
        )}
      </div>

      {tab === 'audit' && canReadAudit ? (
        <AuditLogsPanel />
      ) : canManageUsers ? (
        <UserManagementPanel />
      ) : null}
    </div>
  );
}
