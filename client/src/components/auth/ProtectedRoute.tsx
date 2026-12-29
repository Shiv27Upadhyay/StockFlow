import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Boxes, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { UnauthorizedPage } from '../../pages/UnauthorizedPage';

export function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-slate-700"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-sky-400 shadow-xs">
        <Boxes className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-sky-600" aria-hidden="true" />
        <span>Verifying session…</span>
      </div>
    </div>
  );
}

interface ProtectedRouteProps {
  children: ReactNode;
  requiredPermissions?: string[];
  requiredAnyPermission?: string[];
  allowedRoles?: string[];
}

export function ProtectedRoute({
  children,
  requiredPermissions,
  requiredAnyPermission,
  allowedRoles,
}: ProtectedRouteProps) {
  const { status, isAuthenticated, hasRole, hasPermission } = useAuth();
  const location = useLocation();

  if (status === 'initializing') {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.some((role) => hasRole(role))) {
    return <UnauthorizedPage />;
  }

  if (
    requiredPermissions &&
    requiredPermissions.length > 0 &&
    !requiredPermissions.every((permission) => hasPermission(permission))
  ) {
    return <UnauthorizedPage />;
  }

  if (
    requiredAnyPermission &&
    requiredAnyPermission.length > 0 &&
    !requiredAnyPermission.some((permission) => hasPermission(permission))
  ) {
    return <UnauthorizedPage />;
  }

  return <>{children}</>;
}
