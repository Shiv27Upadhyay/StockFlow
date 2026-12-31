import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createUser,
  getUserById,
  listRoles,
  listUsers,
  updateUser,
  updateUserStatus,
} from '../services/userService.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { badRequestError, unauthorizedError } from '../utils/appError.js';
import { paginationQuerySchema, uuidSchema } from '../utils/validation.js';

const listUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  roleId: uuidSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const createUserBodySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Must be a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.'),
  employeeCode: z.string().trim().max(24).nullable().optional(),
  phone: z.string().trim().max(24).nullable().optional(),
  roleId: uuidSchema,
  outletIds: z.array(uuidSchema).optional(),
  primaryOutletId: uuidSchema.nullable().optional(),
  isActive: z.boolean().optional(),
});

const updateUserBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(160).optional(),
    employeeCode: z.string().trim().max(24).nullable().optional(),
    phone: z.string().trim().max(24).nullable().optional(),
    roleId: uuidSchema.optional(),
    outletIds: z.array(uuidSchema).optional(),
    primaryOutletId: uuidSchema.nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided to update a user.',
  });

const updateStatusBodySchema = z.object({
  isActive: z.boolean(),
});

function getRequestMeta(req: Request): AuthRequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

export async function listRolesHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const result = await listRoles();
  res.status(200).json(result);
}

export async function listUsersHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listUsersQuerySchema.parse(req.query);
  const result = await listUsers(query);
  res.status(200).json(result);
}

export async function getUserHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('User ID must be a valid UUID.');
  }
  const user = await getUserById(idResult.data);
  res.status(200).json({ data: user });
}

export async function createUserHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const input = createUserBodySchema.parse(req.body);
  const user = await createUser(input, req.auth.id, getRequestMeta(req));
  res.status(201).json({ data: user });
}

export async function updateUserHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('User ID must be a valid UUID.');
  }
  const input = updateUserBodySchema.parse(req.body);
  const user = await updateUser(idResult.data, input, req.auth.id, getRequestMeta(req));
  res.status(200).json({ data: user });
}

export async function updateUserStatusHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('User ID must be a valid UUID.');
  }
  const input = updateStatusBodySchema.parse(req.body);
  const user = await updateUserStatus(idResult.data, input.isActive, req.auth.id, getRequestMeta(req));
  res.status(200).json({ data: user });
}
