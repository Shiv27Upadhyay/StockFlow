import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import type { NavItem } from '../types/navigation';

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    path: '/',
    icon: LayoutDashboard,
    availability: 'ready',
    summary: 'System foundation status, live API health check, and StockFlow architecture roadmap.',
  },
  {
    id: 'daily-stock',
    label: 'Daily Stock',
    path: '/daily-stock',
    icon: ClipboardList,
    availability: 'planned',
    summary: 'Daily opening, stock received, closing count, and normal consumption tracking per outlet.',
    plannedScope: [
      'Enforce unique (Date, Outlet, Ingredient) stock logs',
      'Auto-carryover Day-N opening stock from Day-(N-1) closing stock',
      'Surface Closing > Available and Low-Stock alerts inline',
    ],
  },
  {
    id: 'food-waste',
    label: 'Food Waste',
    path: '/food-waste',
    icon: Trash2,
    availability: 'planned',
    summary: 'Granular waste incident logging with standardised reasons, INR cost snapshots, and reconciliation.',
    plannedScope: [
      'Log multiple waste reasons per outlet, ingredient, and date',
      'Snapshot unit cost at entry time so historical INR totals stay accurate',
      'Reconcile waste against daily stock without double deduction',
    ],
  },
  {
    id: 'outlets',
    label: 'Outlets',
    path: '/outlets',
    icon: Store,
    availability: 'planned',
    summary: 'Central registry for cloud-kitchen outlets, zones, managers, and operational status.',
    plannedScope: [
      'Manage active and inactive outlets beyond the initial 12-outlet roster',
      'Assign outlet managers and kitchen staff via role-based access control',
      'Support per-outlet reorder threshold overrides',
    ],
  },
  {
    id: 'ingredients',
    label: 'Ingredients',
    path: '/ingredients',
    icon: Package,
    availability: 'planned',
    summary: 'Standardised ingredient catalogue with strict unit governance, unit costs, and reorder levels.',
    plannedScope: [
      'Preserve unit consistency (kg, L, pcs, g, ml, pack) across all outlets',
      'Soft-deactivate discontinued ingredients to retain historical logs',
      'Track unit cost history for accurate financial reporting',
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    path: '/analytics',
    icon: BarChart3,
    availability: 'planned',
    summary: 'Multi-outlet KPIs, date-range filtering, consumption breakdowns, and waste-cost charts.',
    plannedScope: [
      'Filter KPIs, outlet tables, and ingredient tables by outlet and date range',
      'Render Recharts visualisations for waste cost by outlet, ingredient, and reason',
      'Export reconciled summaries to CSV and XLSX',
    ],
  },
  {
    id: 'governance',
    label: 'Audit & Access',
    path: '/governance',
    icon: ShieldCheck,
    availability: 'planned',
    summary: 'Authentication, role permissions, immutable audit trails, and reconciliation diagnostics.',
    plannedScope: [
      'Role-based access control for Central Admin, Outlet Manager, and Kitchen Staff',
      'Track record creation, edits, and variance notes in an immutable audit log',
      'Centralise reconciliation warnings (orphan waste, over-waste, variances)',
    ],
  },
];
