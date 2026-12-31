import type {
  ApiErrorBody,
  AuthSessionResponse,
  CurrentUserResponse,
  LoginPayload,
  LogoutAllResponse,
  LogoutResponse,
} from '../types/auth';
import type { DashboardFilters, DashboardResponse } from '../types/dashboard';
import type {
  AuditListResponse,
  AuditQueryParams,
  AuditSummaryResponse,
  CreateUserPayload,
  RoleListResponse,
  UpdateUserPayload,
  UserListResponse,
  UserQueryParams,
  UserResponse,
} from '../types/governance';
import type { HealthCheckPayload } from '../types/health';
import type {
  CategoryQueryParams,
  CreateCategoryPayload,
  CreateIngredientPayload,
  IngredientCategoryListResponse,
  IngredientCategoryResponse,
  IngredientListResponse,
  IngredientQueryParams,
  IngredientResponse,
  UpdateCategoryPayload,
  UpdateIngredientPayload,
} from '../types/ingredient';
import type {
  CreateInventoryPayload,
  InventoryCarryoverResponse,
  InventoryListResponse,
  InventoryQueryParams,
  InventoryResponse,
  UpdateInventoryPayload,
} from '../types/inventory';
import type {
  CreateOutletPayload,
  OutletListResponse,
  OutletQueryParams,
  OutletResponse,
  UpdateOutletPayload,
} from '../types/outlet';
import type {
  CreateWastePayload,
  UpdateWastePayload,
  VoidWastePayload,
  WasteEventResponse,
  WasteListResponse,
  WasteQueryParams,
  WasteReasonListResponse,
  WasteSummaryResponse,
} from '../types/waste';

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

// -----------------------------------------------------------------------------
// Outlets API helpers
// -----------------------------------------------------------------------------

export async function fetchOutlets(
  params: OutletQueryParams = {},
  signal?: AbortSignal,
): Promise<OutletListResponse> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.cityZone?.trim()) qs.set('cityZone', params.cityZone.trim());
  if (params.isActive !== undefined) qs.set('isActive', String(params.isActive));

  const query = qs.toString();
  return apiFetch<OutletListResponse>(query ? `/outlets?${query}` : '/outlets', {
    method: 'GET',
    signal,
  });
}

export async function createOutletRequest(payload: CreateOutletPayload): Promise<OutletResponse> {
  return apiFetch<OutletResponse>('/outlets', {
    method: 'POST',
    body: payload,
  });
}

export async function updateOutletRequest(
  id: string,
  payload: UpdateOutletPayload,
): Promise<OutletResponse> {
  return apiFetch<OutletResponse>(`/outlets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

// -----------------------------------------------------------------------------
// Ingredient Categories & Ingredients API helpers
// -----------------------------------------------------------------------------

export async function fetchIngredientCategories(
  params: CategoryQueryParams = {},
  signal?: AbortSignal,
): Promise<IngredientCategoryListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.isActive !== undefined) qs.set('isActive', String(params.isActive));

  const query = qs.toString();
  return apiFetch<IngredientCategoryListResponse>(
    query ? `/ingredients/categories?${query}` : '/ingredients/categories',
    {
      method: 'GET',
      signal,
    },
  );
}

export async function createIngredientCategoryRequest(
  payload: CreateCategoryPayload,
): Promise<IngredientCategoryResponse> {
  return apiFetch<IngredientCategoryResponse>('/ingredients/categories', {
    method: 'POST',
    body: payload,
  });
}

export async function updateIngredientCategoryRequest(
  id: string,
  payload: UpdateCategoryPayload,
): Promise<IngredientCategoryResponse> {
  return apiFetch<IngredientCategoryResponse>(
    `/ingredients/categories/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function fetchIngredients(
  params: IngredientQueryParams = {},
  signal?: AbortSignal,
): Promise<IngredientListResponse> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.categoryId?.trim()) qs.set('categoryId', params.categoryId.trim());
  if (params.isActive !== undefined) qs.set('isActive', String(params.isActive));

  const query = qs.toString();
  return apiFetch<IngredientListResponse>(query ? `/ingredients?${query}` : '/ingredients', {
    method: 'GET',
    signal,
  });
}

export async function createIngredientRequest(
  payload: CreateIngredientPayload,
): Promise<IngredientResponse> {
  return apiFetch<IngredientResponse>('/ingredients', {
    method: 'POST',
    body: payload,
  });
}

export async function updateIngredientRequest(
  id: string,
  payload: UpdateIngredientPayload,
): Promise<IngredientResponse> {
  return apiFetch<IngredientResponse>(`/ingredients/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

// -----------------------------------------------------------------------------
// Daily Inventory Logs API helpers
// -----------------------------------------------------------------------------

export async function fetchInventoryLogs(
  params: InventoryQueryParams = {},
  signal?: AbortSignal,
): Promise<InventoryListResponse> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.outletId?.trim()) qs.set('outletId', params.outletId.trim());
  if (params.ingredientId?.trim()) qs.set('ingredientId', params.ingredientId.trim());
  if (params.logDate?.trim()) qs.set('logDate', params.logDate.trim());
  if (params.startDate?.trim()) qs.set('startDate', params.startDate.trim());
  if (params.endDate?.trim()) qs.set('endDate', params.endDate.trim());
  if (params.status) qs.set('status', params.status);

  const query = qs.toString();
  return apiFetch<InventoryListResponse>(query ? `/inventory?${query}` : '/inventory', {
    method: 'GET',
    signal,
  });
}

export async function fetchInventoryCarryover(
  outletId: string,
  ingredientId: string,
  logDate: string,
  signal?: AbortSignal,
): Promise<InventoryCarryoverResponse> {
  const qs = new URLSearchParams({ outletId, ingredientId, logDate });
  return apiFetch<InventoryCarryoverResponse>(`/inventory/carryover?${qs.toString()}`, {
    method: 'GET',
    signal,
  });
}

export async function createInventoryLogRequest(
  payload: CreateInventoryPayload,
): Promise<InventoryResponse> {
  return apiFetch<InventoryResponse>('/inventory', {
    method: 'POST',
    body: payload,
  });
}

export async function updateInventoryLogRequest(
  id: string,
  payload: UpdateInventoryPayload,
): Promise<InventoryResponse> {
  return apiFetch<InventoryResponse>(`/inventory/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

// -----------------------------------------------------------------------------
// Food Waste API helpers
// -----------------------------------------------------------------------------

function buildWasteQueryString(params: WasteQueryParams): string {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.outletId?.trim()) qs.set('outletId', params.outletId.trim());
  if (params.ingredientId?.trim()) qs.set('ingredientId', params.ingredientId.trim());
  if (params.wasteReasonId?.trim()) qs.set('wasteReasonId', params.wasteReasonId.trim());
  if (params.startDate?.trim()) qs.set('startDate', params.startDate.trim());
  if (params.endDate?.trim()) qs.set('endDate', params.endDate.trim());
  if (params.includeVoided !== undefined) qs.set('includeVoided', String(params.includeVoided));
  if (params.reconciliationStatus) qs.set('reconciliationStatus', params.reconciliationStatus);
  return qs.toString();
}

export async function fetchWasteReasons(signal?: AbortSignal): Promise<WasteReasonListResponse> {
  return apiFetch<WasteReasonListResponse>('/waste/reasons', {
    method: 'GET',
    signal,
  });
}

export async function fetchWasteEvents(
  params: WasteQueryParams = {},
  signal?: AbortSignal,
): Promise<WasteListResponse> {
  const query = buildWasteQueryString(params);
  return apiFetch<WasteListResponse>(query ? `/waste?${query}` : '/waste', {
    method: 'GET',
    signal,
  });
}

export async function fetchWasteSummary(
  params: Omit<WasteQueryParams, 'page' | 'limit' | 'includeVoided'> = {},
  signal?: AbortSignal,
): Promise<WasteSummaryResponse> {
  const query = buildWasteQueryString(params);
  return apiFetch<WasteSummaryResponse>(query ? `/waste/summary?${query}` : '/waste/summary', {
    method: 'GET',
    signal,
  });
}

export async function createWasteEventRequest(
  payload: CreateWastePayload,
): Promise<WasteEventResponse> {
  return apiFetch<WasteEventResponse>('/waste', {
    method: 'POST',
    body: payload,
  });
}

export async function updateWasteEventRequest(
  id: string,
  payload: UpdateWastePayload,
): Promise<WasteEventResponse> {
  return apiFetch<WasteEventResponse>(`/waste/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function voidWasteEventRequest(
  id: string,
  payload: VoidWastePayload,
): Promise<WasteEventResponse> {
  return apiFetch<WasteEventResponse>(`/waste/${encodeURIComponent(id)}/void`, {
    method: 'POST',
    body: payload,
  });
}

// -----------------------------------------------------------------------------
// Dashboard & Analytics API helper
// -----------------------------------------------------------------------------

export async function fetchDashboardAnalytics(
  params: DashboardFilters = {},
  signal?: AbortSignal,
): Promise<DashboardResponse> {
  const qs = new URLSearchParams();
  if (params.outletId?.trim()) qs.set('outletId', params.outletId.trim());
  if (params.startDate?.trim()) qs.set('startDate', params.startDate.trim());
  if (params.endDate?.trim()) qs.set('endDate', params.endDate.trim());
  const query = qs.toString();
  return apiFetch<DashboardResponse>(query ? `/dashboard?${query}` : '/dashboard', {
    method: 'GET',
    signal,
  });
}

// -----------------------------------------------------------------------------
// Audit Logs API helpers (read-only)
// -----------------------------------------------------------------------------

function buildAuditQueryString(params: AuditQueryParams): string {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.actorUserId) qs.set('actorUserId', params.actorUserId);
  if (params.action) qs.set('action', params.action);
  if (params.entityType?.trim()) qs.set('entityType', params.entityType.trim());
  if (params.entityId) qs.set('entityId', params.entityId);
  if (params.outletId) qs.set('outletId', params.outletId);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  return qs.toString();
}

export async function fetchAuditLogs(
  params: AuditQueryParams = {},
  signal?: AbortSignal,
): Promise<AuditListResponse> {
  const query = buildAuditQueryString(params);
  return apiFetch<AuditListResponse>(query ? `/audit?${query}` : '/audit', {
    method: 'GET',
    signal,
  });
}

export async function fetchAuditSummary(
  params: Omit<AuditQueryParams, 'page' | 'limit'> = {},
  signal?: AbortSignal,
): Promise<AuditSummaryResponse> {
  const query = buildAuditQueryString(params);
  return apiFetch<AuditSummaryResponse>(query ? `/audit/summary?${query}` : '/audit/summary', {
    method: 'GET',
    signal,
  });
}

// -----------------------------------------------------------------------------
// User Access Management API helpers (CENTRAL_ADMIN only)
// -----------------------------------------------------------------------------

export async function fetchRoles(signal?: AbortSignal): Promise<RoleListResponse> {
  return apiFetch<RoleListResponse>('/users/roles', {
    method: 'GET',
    signal,
  });
}

export async function fetchUsers(
  params: UserQueryParams = {},
  signal?: AbortSignal,
): Promise<UserListResponse> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.roleId) qs.set('roleId', params.roleId);
  if (params.isActive !== undefined) qs.set('isActive', String(params.isActive));
  const query = qs.toString();
  return apiFetch<UserListResponse>(query ? `/users?${query}` : '/users', {
    method: 'GET',
    signal,
  });
}

export async function createUserRequest(payload: CreateUserPayload): Promise<UserResponse> {
  return apiFetch<UserResponse>('/users', {
    method: 'POST',
    body: payload,
  });
}

export async function updateUserRequest(
  id: string,
  payload: UpdateUserPayload,
): Promise<UserResponse> {
  return apiFetch<UserResponse>(`/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function updateUserStatusRequest(
  id: string,
  isActive: boolean,
): Promise<UserResponse> {
  return apiFetch<UserResponse>(`/users/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { isActive },
  });
}
