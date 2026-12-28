import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/api';
import type { HealthCheckPayload, HealthConnectionState } from '../types/health';

interface UseHealthCheckResult {
  state: HealthConnectionState;
  data: HealthCheckPayload | null;
  error: string | null;
  latencyMs: number | null;
  refresh: () => void;
}

export function useHealthCheck(): UseHealthCheckResult {
  const [state, setState] = useState<HealthConnectionState>('checking');
  const [data, setData] = useState<HealthCheckPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => {
    setTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const start = performance.now();
    setState('checking');
    setError(null);

    fetchHealthStatus(controller.signal)
      .then((payload) => {
        setData(payload);
        setLatencyMs(Math.round(performance.now() - start));
        setState('connected');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setData(null);
        setLatencyMs(null);
        setState('offline');
        setError(err instanceof Error ? err.message : 'Unable to reach backend API');
      });

    return () => controller.abort();
  }, [tick]);

  return { state, data, error, latencyMs, refresh };
}
