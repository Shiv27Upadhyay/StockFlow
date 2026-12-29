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
  /** All listed DB permission keys must be present to view this item. */
  requiredPermissions?: string[];
  /** At least one listed DB permission key must be present to view this item. */
  requiredAnyPermission?: string[];
  /** If set, user must hold one of these role codes. */
  allowedRoles?: string[];
}
