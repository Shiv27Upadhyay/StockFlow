import { Link } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import type { NavItem } from '../types/navigation';

interface ModulePlaceholderPageProps {
  module: NavItem;
}

export function ModulePlaceholderPage({ module }: ModulePlaceholderPageProps) {
  const Icon = module.icon;

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">{module.label}</h1>
              <Badge variant="warning">
                <Construction className="h-3 w-3" aria-hidden="true" />
                Not Implemented Yet
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">{module.summary}</p>
          </div>
        </div>

        <Link
          to="/"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Overview
        </Link>
      </div>

      <div className="mt-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Planned Capabilities (Pending Database Schema &amp; API)
        </h2>
        {module.plannedScope && module.plannedScope.length > 0 ? (
          <ul className="space-y-2 text-sm text-slate-600">
            {module.plannedScope.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          This route is part of the StockFlow navigation shell. No synthetic records, dummy tables,
          or simulated saves are active here until the PostgreSQL schema and backend endpoints are
          approved.
        </div>
      </div>
    </Card>
  );
}
