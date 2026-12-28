import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white shadow-xs transition-colors duration-150',
        className,
      )}
    >
      {children}
    </div>
  );
}
