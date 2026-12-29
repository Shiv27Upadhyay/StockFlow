import type {
  ApiErrorBody,
  AuthSessionResponse,
  CurrentUserResponse,
  LoginPayload,
  LogoutAllResponse,
  LogoutResponse,
} from '../types/auth';
import type { HealthCheckPayload } from '../types/health';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';

// Endpoints excluded from automatic 401 refresh-and-retry.
const AUTH_RETRY_EXCLUDED_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/logout-all',
]);

// Module-scoped in-memory access token (never stored in localStorage/sessionStorage).
let accessToken: string | null = null;

// Shared in-flight refresh promise to deduplicate concurrent refresh calls.
let refreshPromise: Promise<AuthSessionResponse> | null = null;

// Callback invoked when a refresh attempt fails and the session must be cleared.
let sessionExpiredHandler: (() => void) | null = null;

export class ApiError extends Error {
  public readonly status: number;
  public readonly error: string;

  constructor(status: number, error: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function setAccessToken(token: string | null): void {
  accessToken = token && token.length > 0 ? token : null;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function registerSessionExpiredHandler(handler: (() => void) | null): () => void {
  sessionExpiredHandler = handler;
  return () => {
    if (sessionExpiredHandler === handler) {
      sessionExpiredHandler = null;
    }
  };
}

function normalizePath(path: string): string {
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return withSlash.split('?')[0] ?? withSlash;
}

function isAuthRetryExcludedPath(path: string): boolean {
  return AUTH_RETRY_EXCLUDED_PATHS.has(normalizePath(path));
}

function buildUrl(path: string): string {
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${withSlash}`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const fallbackError = response.statusText || 'Request Error';
  const fallbackMessage = `Request failed with HTTP ${response.status}`;

  try {
    const body = (await response.json()) as ApiErrorBody;
    return new ApiError(
      response.status,
      typeof body.error === 'string' && body.error.length > 0 ? body.error : fallbackError,
      typeof body.message === 'string' && body.message.length > 0 ? body.message : fallbackMessage,
    );
  } catch {
    return new ApiError(response.status, fallbackError, fallbackMessage);
  }
}

async function parseSuccessResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Skip attaching Authorization Bearer header even when a token is in memory. */
  skipAuthHeader?: boolean;
  /** Skip automatic 401 refresh-and-retry for this call. */
  skipAuthRefresh?: boolean;
}

interface InternalFetchOptions extends ApiFetchOptions {
  _hasRetried?: boolean;
}

function notifySessionExpired(): void {
  setAccessToken(null);
  sessionExpiredHandler?.();
}

async function executeRefresh(): Promise<AuthSessionResponse> {
  const response = await fetch(buildUrl('/auth/refresh'), {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const session = await parseSuccessResponse<AuthSessionResponse>(response);
  setAccessToken(session.accessToken);
  return session;
}

function getOrStartRefresh(): Promise<AuthSessionResponse> {
  if (!refreshPromise) {
    refreshPromise = executeRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const internal = options as InternalFetchOptions;
  const {
    body,
    headers: rawHeaders,
    skipAuthHeader = false,
    skipAuthRefresh = false,
    _hasRetried = false,
    ...rest
  } = internal;

  const headers = new Headers(rawHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  let serializedBody: BodyInit | undefined;
  if (body instanceof FormData || typeof body === 'string' || body instanceof Blob) {
    serializedBody = body;
  } else if (body !== undefined) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    serializedBody = JSON.stringify(body);
  }

  if (!skipAuthHeader && accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  // Network errors / aborts propagate directly without retry loops.
  const response = await fetch(buildUrl(path), {
    ...rest,
    headers,
    body: serializedBody,
    credentials: 'include',
  });

  if (response.ok) {
    return parseSuccessResponse<T>(response);
  }

  const canAttemptRefresh =
    response.status === 401 &&
    !skipAuthRefresh &&
    !_hasRetried &&
    !isAuthRetryExcludedPath(path);

  if (canAttemptRefresh) {
    try {
      await getOrStartRefresh();
    } catch (refreshError) {
      notifySessionExpired();
      throw refreshError;
    }

    return apiFetch<T>(path, {
      ...options,
      _hasRetried: true,
    } as InternalFetchOptions);
  }

  throw await parseErrorResponse(response);
}

// -----------------------------------------------------------------------------
// Health check (existing public API preserved)
// -----------------------------------------------------------------------------

export async function fetchHealthStatus(signal?: AbortSignal): Promise<HealthCheckPayload> {
  return apiFetch<HealthCheckPayload>('/health', {
    method: 'GET',
    signal,
    skipAuthHeader: true,
    skipAuthRefresh: true,
  });
}

// -----------------------------------------------------------------------------
// Authentication API helpers
// -----------------------------------------------------------------------------

export async function loginRequest(
  email: string,
  password: string,
): Promise<AuthSessionResponse> {
  const payload: LoginPayload = { email, password };
  const session = await apiFetch<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthHeader: true,
    skipAuthRefresh: true,
  });
  setAccessToken(session.accessToken);
  return session;
}

/**
 * Rotates the HttpOnly refresh cookie and returns a fresh access token + user payload.
 * Deduplicated across concurrent callers so React StrictMode or parallel 401s
 * trigger only a single POST /api/auth/refresh request.
 */
export async function refreshRequest(): Promise<AuthSessionResponse> {
  try {
    return await getOrStartRefresh();
  } catch (err) {
    // Only clear token on auth rejection (401/403), or on any failure when no valid token exists.
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      setAccessToken(null);
    }
    throw err;
  }
}

export async function logoutRequest(): Promise<LogoutResponse> {
  try {
    return await apiFetch<LogoutResponse>('/auth/logout', {
      method: 'POST',
      skipAuthHeader: true,
      skipAuthRefresh: true,
    });
  } finally {
    setAccessToken(null);
  }
}

export async function logoutAllRequest(): Promise<LogoutAllResponse> {
  try {
    return await apiFetch<LogoutAllResponse>('/auth/logout-all', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  } finally {
    setAccessToken(null);
  }
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<CurrentUserResponse> {
  return apiFetch<CurrentUserResponse>('/auth/me', {
    method: 'GET',
    signal,
  });
}
