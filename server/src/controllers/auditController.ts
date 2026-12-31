import { AuditAction } from '@prisma/client';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { getAuditLogById, getAuditSummary, listAuditLogs } from '../services/auditService.js';
import { badRequestError, unauthorizedError } from '../utils/appError.js';
import { isoDateSchema, paginationQuerySchema, uuidSchema } from '../utils/validation.js';

const auditFilterFields = {
  actorUserId: uuidSchema.optional(),
  action: z.nativeEnum(AuditAction).optional(),
  entityType: z.string().trim().max(60).optional(),
  entityId: uuidSchema.optional(),
  outletId: uuidSchema.optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  search: z.string().trim().max(120).optional(),
};

const listAuditQuerySchema = paginationQuerySchema
  .extend(auditFilterFields)
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate cannot be earlier than startDate.',
    path: ['endDate'],
  });

const summaryAuditQuerySchema = z
  .object(auditFilterFields)
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate cannot be earlier than startDate.',
    path: ['endDate'],
  });

export async function listAuditHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listAuditQuerySchema.parse(req.query);
  const result = await listAuditLogs(req.auth, query);
  res.status(200).json(result);
}

export async function getAuditSummaryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = summaryAuditQuerySchema.parse(req.query);
  const result = await getAuditSummary(req.auth, query);
  res.status(200).json(result);
}

export async function getAuditByIdHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Audit log ID must be a valid UUID.');
  }
  const entry = await getAuditLogById(req.auth, idResult.data);
  res.status(200).json({ data: entry });
}
