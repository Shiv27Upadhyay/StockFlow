import type { ReactElement } from 'react';
import { BarChart3 } from 'lucide-react';
import { ResponsiveContainer } from 'recharts';
import { Card } from './Card';
import { Badge } from './Badge';

interface ChartFrameProps {
  title: string;
  description: string;
  badgeLabel?: string;
  children?: ReactElement;
}

/**
 * Reusable chart shell powered by Recharts ResponsiveContainer.
 * Renders an honest awaiting-schema state when no live dataset is wired.
 */
export function ChartFrame({ title, description, badgeLabel, children }: ChartFrameProps) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
        <Badge variant={children ? 'success' : 'neutral'}>
          {badgeLabel ?? (children ? 'Live Data' : 'Awaiting API')}
        </Badge>
      </div>

      {children ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
          <BarChart3 className="mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-700">Recharts Container Ready</p>
          <p className="mt-1 max-w-xs text-xs text-slate-500">
            No placeholder metrics shown. Real visualisations will bind once database models and API endpoints are approved.
          </p>
        </div>
      )}
    </Card>
  );
}
