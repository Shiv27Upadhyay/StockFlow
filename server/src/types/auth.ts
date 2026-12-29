export interface AuthenticatedRole {
  id: string;
  code: string;
  name: string;
  isGlobalScope: boolean;
}

export interface AuthenticatedOutlet {
  id: string;
  code: string;
  name: string;
  isPrimary: boolean;
}

export interface AuthenticatedUser {
  id: string;
  employeeCode: string | null;
  fullName: string;
  email: string;
  role: AuthenticatedRole;
  permissions: string[];
  outlets: AuthenticatedOutlet[];
  /** Convenience list of assigned outlet UUIDs (empty for global-scope users unless assigned). */
  assignedOutletIds: string[];
}

export interface AccessTokenPayload {
  sub: string;
  role: string;
  iss?: string;
  aud?: string;
  iat?: number;
  exp?: number;
}

export interface AuthRequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthenticatedUser;
    }
  }
}
