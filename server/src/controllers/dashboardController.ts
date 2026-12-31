import type { Request, Response } from 'express';
import { z } from 'zod';
import { getDashboardAnalytics } from '../services/dashboardService.js';
import { unauthorizedError } from '../utils/appError.js';
import { isoDateSchema, uuidSchema } from '../utils/validation.js';

const dashboardQuerySchema = z
  .object({
    outletId: uuidSchema.optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate cannot be earlier than startDate.',
    path: ['endDate'],
  });

export async function getDashboardHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = dashboardQuerySchema.parse(req.query);
  const data = await getDashboardAnalytics(req.auth, query);
  res.status(200).json({ data });
}
