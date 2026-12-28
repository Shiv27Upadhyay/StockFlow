import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import type { HealthResponse } from '../types/health.js';

export function getHealth(_req: Request, res: Response<HealthResponse>): void {
  res.status(200).json({
    status: 'ok',
    service: 'stockflow-api',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    databaseConfigured: env.databaseUrlConfigured,
  });
}
