import { InventoryLogStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createInventoryLog,
  getInventoryCarryover,
  getInventoryLogById,
  listInventoryLogs,
  updateInventoryLog,
} from '../services/inventoryService.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { badRequestError, unauthorizedError } from '../utils/appError.js';
import {
  isoDateSchema,
  paginationQuerySchema,
  quantitySchema,
  uuidSchema,
} from '../utils/validation.js';

const listInventoryQuerySchema = paginationQuerySchema
  .extend({
    search: z.string().trim().max(140).optional(),
    outletId: uuidSchema.optional(),
    ingredientId: uuidSchema.optional(),
    logDate: isoDateSchema.optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
    status: z.nativeEnum(InventoryLogStatus).optional(),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: 'endDate cannot be earlier than startDate.',
      path: ['endDate'],
    },
  );

const carryoverQuerySchema = z.object({
  outletId: uuidSchema,
  ingredientId: uuidSchema,
  logDate: isoDateSchema,
});

const createInventoryBodySchema = z.object({
  logDate: isoDateSchema,
  outletId: uuidSchema,
  ingredientId: uuidSchema,
  openingStock: quantitySchema,
  receivedQty: quantitySchema.optional(),
  closingStock: quantitySchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});

const updateInventoryBodySchema = z
  .object({
    openingStock: quantitySchema.optional(),
    receivedQty: quantitySchema.optional(),
    closingStock: quantitySchema.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update a daily inventory log.',
  });

function getRequestMeta(req: Request): AuthRequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

export async function listInventoryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listInventoryQuerySchema.parse(req.query);
  const result = await listInventoryLogs(req.auth, query);
  res.status(200).json(result);
}

export async function listInventoryByOutletDateHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const outletResult = uuidSchema.safeParse(req.params.outletId);
  if (!outletResult.success) {
    throw badRequestError('Outlet ID must be a valid UUID.');
  }
  const dateResult = isoDateSchema.safeParse(req.params.logDate);
  if (!dateResult.success) {
    throw badRequestError('Date must be a valid YYYY-MM-DD calendar date.');
  }
  const result = await listInventoryLogs(req.auth, {
    page: 1,
    limit: 100,
    outletId: outletResult.data,
    logDate: dateResult.data,
  });
  res.status(200).json(result);
}

export async function getInventoryCarryoverHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = carryoverQuerySchema.parse(req.query);
  const result = await getInventoryCarryover(req.auth, query);
  res.status(200).json({ data: result });
}

export async function getInventoryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Inventory log ID must be a valid UUID.');
  }
  const log = await getInventoryLogById(req.auth, idResult.data);
  res.status(200).json({ data: log });
}

export async function createInventoryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const input = createInventoryBodySchema.parse(req.body);
  const log = await createInventoryLog(req.auth, input, getRequestMeta(req));
  res.status(201).json({ data: log });
}

export async function updateInventoryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Inventory log ID must be a valid UUID.');
  }
  const input = updateInventoryBodySchema.parse(req.body);
  const log = await updateInventoryLog(req.auth, idResult.data, input, getRequestMeta(req));
  res.status(200).json({ data: log });
}
