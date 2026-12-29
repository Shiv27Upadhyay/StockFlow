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
  assignedOutletIds: string[];
}

export interface AuthSessionResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: AuthenticatedUser;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LogoutResponse {
  message: string;
}

export interface LogoutAllResponse {
  message: string;
  revokedSessions: number;
}

export interface CurrentUserResponse {
  user: AuthenticatedUser;
}

export interface ApiErrorBody {
  error?: string;
  message?: string;
}
