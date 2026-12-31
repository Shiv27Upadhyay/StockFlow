import type { PaginationMeta } from './outlet';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'DEACTIVATE'
  | 'LOGIN'
  | 'LOGOUT'
  | 'TOKEN_REFRESH'
  | 'TOKEN_REVOKE'
  | 'APPROVE'
  | 'REJECT'
  | 'DISPATCH'
  | 'RECEIVE'
  | 'RECONCILE'
  | 'ADJUST'
  | 'REVERSE'
  | 'VOID';

export const AUDIT_ACTIONS: AuditAction[] = [
  'CREATE',
  'UPDATE',
  'DEACTIVATE',
  'VOID',
  'LOGIN',
  'LOGOUT',
  'TOKEN_REFRESH',
  'TOKEN_REVOKE',
  'APPROVE',
  'REJECT',
  'DISPATCH',
  'RECEIVE',
  'RECONCILE',
  'ADJUST',
  'REVERSE',
  'DELETE',
];

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  outletId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
  createdAt: string;
  actor: {
    id: string;
    fullName: string;
    email: string;
    role: { code: string; name: string };
  } | null;
  outlet: {
    id: string;
    code: string;
    name: string;
  } | null;
}

export interface AuditSummary {
  totalEvents: number;
  uniqueActors: number;
  byAction: Array<{ action: AuditAction; count: number }>;
  byEntityType: Array<{ entityType: string; count: number }>;
}

export interface AuditListResponse {
  data: AuditLogEntry[];
  pagination: PaginationMeta;
}

export interface AuditSummaryResponse {
  data: AuditSummary;
}

export interface AuditQueryParams {
  page?: number;
  limit?: number;
  actorUserId?: string;
  action?: AuditAction;
  entityType?: string;
  entityId?: string;
  outletId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface RoleOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isGlobalScope: boolean;
  permissionCount: number;
}

export interface ManagedUserOutlet {
  id: string;
  code: string;
  name: string;
  isPrimary: boolean;
}

export interface ManagedUser {
  id: string;
  employeeCode: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  roleId: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  role: {
    id: string;
    code: string;
    name: string;
    isGlobalScope: boolean;
  };
  outlets: ManagedUserOutlet[];
}

export interface RoleListResponse {
  data: RoleOption[];
}

export interface UserListResponse {
  data: ManagedUser[];
  pagination: PaginationMeta;
}

export interface UserResponse {
  data: ManagedUser;
}

export interface UserQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  roleId?: string;
  isActive?: boolean;
}

export interface CreateUserPayload {
  fullName: string;
  email: string;
  password: string;
  employeeCode?: string | null;
  phone?: string | null;
  roleId: string;
  outletIds?: string[];
  primaryOutletId?: string | null;
}

export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  employeeCode?: string | null;
  phone?: string | null;
  roleId?: string;
  outletIds?: string[];
  primaryOutletId?: string | null;
}
