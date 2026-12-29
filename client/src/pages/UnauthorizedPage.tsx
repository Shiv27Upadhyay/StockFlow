import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Card } from '../components/ui/Card';

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/80">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
          403 · Access Restricted
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
          You do not have permission to view this page
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          Your current account role does not include access to this resource. If you believe this is
          an error, contact a Central Admin to review your role permissions or outlet assignments.
        </p>

        <div className="mt-6 flex justify-center">
          <Link
            to="/"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </div>
      </Card>
    </div>
  );
}
