import type { HealthCheckPayload } from '../types/health';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';

export async function fetchHealthStatus(signal?: AbortSignal): Promise<HealthCheckPayload> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Health check returned HTTP ${response.status}`);
  }

  return (await response.json()) as HealthCheckPayload;
}
