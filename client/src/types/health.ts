export interface HealthCheckPayload {
  status: 'ok';
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  databaseConfigured: boolean;
}

export type HealthConnectionState = 'checking' | 'connected' | 'offline';
