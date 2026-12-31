import { WasteReconciliationStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createWasteEvent,
  getWasteEventById,
  getWasteSummary,
  listWasteEvents,
  listWasteReasons,
  updateWasteEvent,
  voidWasteEvent,
} from '../services/wasteService.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { badRequestError, unauthorizedError } from '../utils/appError.js';
import {
  isoDateSchema,
  paginationQuerySchema,
  positiveQuantitySchema,
  uuidSchema,
} from '../utils/validation.js';

const wasteFilterFields = {
  search: z.string().trim().max(140).optional(),
  outletId: uuidSchema.optional(),
  ingredientId: uuidSchema.optional(),
  wasteReasonId: uuidSchema.optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  includeVoided: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  reconciliationStatus: z.nativeEnum(WasteReconciliationStatus).optional(),
};

const listWasteQuerySchema = paginationQuerySchema
  .extend(wasteFilterFields)
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate cannot be earlier than startDate.',
    path: ['endDate'],
  });

const summaryWasteQuerySchema = z
  .object(wasteFilterFields)
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate cannot be earlier than startDate.',
    path: ['endDate'],
  });

const createWasteBodySchema = z.object({
  wasteDate: isoDateSchema,
  outletId: uuidSchema,
  ingredientId: uuidSchema,
  wasteReasonId: uuidSchema,
  wastedQty: positiveQuantitySchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});

const updateWasteBodySchema = z
  .object({
    wasteReasonId: uuidSchema.optional(),
    wastedQty: positiveQuantitySchema.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided to update a food waste event.',
  });

const voidWasteBodySchema = z.object({
  voidReason: z
    .string()
    .trim()
    .min(3, 'Void reason must be at least 3 characters.')
    .max(500, 'Void reason cannot exceed 500 characters.'),
});

function getRequestMeta(req: Request): AuthRequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

export async function listWasteReasonsHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const result = await listWasteReasons();
  res.status(200).json(result);
}

export async function getWasteSummaryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = summaryWasteQuerySchema.parse(req.query);
  const result = await getWasteSummary(req.auth, query);
  res.status(200).json(result);
}

export async function listWasteEventsHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listWasteQuerySchema.parse(req.query);
  const result = await listWasteEvents(req.auth, query);
  res.status(200).json(result);
}

export async function getWasteEventHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Waste event ID must be a valid UUID.');
  }
  const event = await getWasteEventById(req.auth, idResult.data);
  res.status(200).json({ data: event });
}

export async function createWasteEventHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const input = createWasteBodySchema.parse(req.body);
  const event = await createWasteEvent(req.auth, input, getRequestMeta(req));
  res.status(201).json({ data: event });
}

export async function updateWasteEventHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Waste event ID must be a valid UUID.');
  }
  const input = updateWasteBodySchema.parse(req.body);
  const event = await updateWasteEvent(req.auth, idResult.data, input, getRequestMeta(req));
  res.status(200).json({ data: event });
}

export async function voidWasteEventHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Waste event ID must be a valid UUID.');
  }
  const input = voidWasteBodySchema.parse(req.body);
  const event = await voidWasteEvent(req.auth, idResult.data, input, getRequestMeta(req));
  res.status(200).json({ data: event });
}
