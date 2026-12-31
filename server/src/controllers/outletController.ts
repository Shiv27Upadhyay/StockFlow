import type { Request, Response } from 'express';
import { z } from 'zod';
import { createOutlet, listOutlets, updateOutlet } from '../services/outletService.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { badRequestError, unauthorizedError } from '../utils/appError.js';
import { paginationQuerySchema, uuidSchema } from '../utils/validation.js';

const outletCodeSchema = z
  .string()
  .trim()
  .min(2, 'Outlet code must be at least 2 characters.')
  .max(20, 'Outlet code cannot exceed 20 characters.')
  .regex(/^[A-Za-z0-9-]+$/, 'Outlet code may only contain letters, numbers, and hyphens.');

const listOutletsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  cityZone: z.string().trim().max(80).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const createOutletBodySchema = z.object({
  code: outletCodeSchema,
  name: z.string().trim().min(2, 'Outlet name must be at least 2 characters.').max(120),
  cityZone: z.string().trim().min(2, 'City / Zone must be at least 2 characters.').max(80),
  address: z.string().trim().max(500).nullable().optional(),
  managerName: z.string().trim().max(120).nullable().optional(),
  contactInfo: z.string().trim().max(120).nullable().optional(),
  timezone: z.string().trim().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
});

const updateOutletBodySchema = createOutletBodySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update an outlet.',
  });

function getRequestMeta(req: Request): AuthRequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

export async function listOutletsHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listOutletsQuerySchema.parse(req.query);
  const result = await listOutlets(req.auth, query);
  res.status(200).json(result);
}

export async function createOutletHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const input = createOutletBodySchema.parse(req.body);
  const outlet = await createOutlet(input, req.auth.id, getRequestMeta(req));
  res.status(201).json({ data: outlet });
}

export async function updateOutletHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Outlet ID must be a valid UUID.');
  }
  const input = updateOutletBodySchema.parse(req.body);
  const outlet = await updateOutlet(idResult.data, input, req.auth.id, getRequestMeta(req));
  res.status(200).json({ data: outlet });
}
