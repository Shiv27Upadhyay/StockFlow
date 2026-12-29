import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { loadUserAuthContext } from '../services/authService.js';
import type { AuthenticatedUser } from '../types/auth.js';
import { badRequestError, forbiddenError, unauthorizedError } from '../utils/appError.js';
import { verifyAccessToken } from '../utils/token.js';

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token.trim();
}

/**
 * Verifies the Bearer access JWT and loads fresh role, DB permissions,
 * and active outlet assignments into `req.auth`.
 */
export const requireAuth: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw unauthorizedError('Missing Bearer access token.');
    }

    const payload = verifyAccessToken(token);
    const authUser = await loadUserAuthContext(payload.sub);
    if (!authUser) {
      throw unauthorizedError('Account is inactive or unavailable.');
    }

    req.auth = authUser;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Restricts a route to one or more system role codes (e.g. CENTRAL_ADMIN, OUTLET_MANAGER).
 */
export function requireRole(...allowedRoles: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(unauthorizedError());
      return;
    }
    if (!allowedRoles.includes(req.auth.role.code)) {
      next(forbiddenError('Insufficient role privileges.'));
      return;
    }
    next();
  };
}

/**
 * Restricts a route to users whose role holds ALL specified permission keys in PostgreSQL.
 */
export function requirePermission(...requiredPermissions: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(unauthorizedError());
      return;
    }
    const granted = new Set(req.auth.permissions);
    const missing = requiredPermissions.filter((key) => !granted.has(key));
    if (missing.length > 0) {
      next(forbiddenError(`Missing required permission: ${missing.join(', ')}`));
      return;
    }
    next();
  };
}

/**
 * Enforces outlet-level data access.
 * - Global-scope roles (CENTRAL_ADMIN) can access all outlets.
 * - Scoped roles (OUTLET_MANAGER, KITCHEN_STAFF) can only access assigned outlets.
 */
export function requireOutletAccess(
  resolveOutletId?: (req: Request) => string | undefined,
): RequestHandler {
  const defaultResolver = (req: Request): string | undefined => {
    const paramId = typeof req.params.outletId === 'string' ? req.params.outletId : undefined;
    const queryId = typeof req.query.outletId === 'string' ? req.query.outletId : undefined;
    const bodyId =
      req.body && typeof req.body === 'object' && typeof req.body.outletId === 'string'
        ? req.body.outletId
        : undefined;
    return paramId ?? queryId ?? bodyId;
  };

  const resolver = resolveOutletId ?? defaultResolver;

  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(unauthorizedError());
      return;
    }

    if (req.auth.role.isGlobalScope) {
      next();
      return;
    }

    const outletId = resolver(req)?.trim();
    if (!outletId) {
      next(badRequestError('outletId is required for outlet-scoped access.'));
      return;
    }

    if (!req.auth.assignedOutletIds.includes(outletId)) {
      next(forbiddenError('You do not have access to this outlet.'));
      return;
    }

    next();
  };
}

/**
 * Returns `'ALL'` for global-scope users (CENTRAL_ADMIN), or the authenticated user's
 * assigned outlet UUID array for Prisma query scoping.
 */
export function getAllowedOutletIds(auth: AuthenticatedUser): string[] | 'ALL' {
  return auth.role.isGlobalScope ? 'ALL' : auth.assignedOutletIds;
}
