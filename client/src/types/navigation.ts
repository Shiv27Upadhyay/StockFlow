import type { LucideIcon } from 'lucide-react';

export type ModuleAvailability = 'ready' | 'planned';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  availability: ModuleAvailability;
  summary: string;
  plannedScope?: string[];
}
