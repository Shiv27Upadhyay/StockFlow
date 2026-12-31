import { MeasurementUnit } from '@prisma/client';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createCategory,
  createIngredient,
  getIngredientById,
  listCategories,
  listIngredients,
  updateCategory,
  updateIngredient,
} from '../services/ingredientService.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { badRequestError, unauthorizedError } from '../utils/appError.js';
import {
  moneySchema,
  paginationQuerySchema,
  quantitySchema,
  uuidSchema,
} from '../utils/validation.js';

const categoryCodeSchema = z
  .string()
  .trim()
  .min(2, 'Category code must be at least 2 characters.')
  .max(30, 'Category code cannot exceed 30 characters.')
  .regex(
    /^[A-Za-z0-9_-]+$/,
    'Category code may only contain letters, numbers, hyphens, and underscores.',
  );

const ingredientCodeSchema = z
  .string()
  .trim()
  .min(2, 'Ingredient code must be at least 2 characters.')
  .max(24, 'Ingredient code cannot exceed 24 characters.')
  .regex(
    /^[A-Za-z0-9-]+$/,
    'Ingredient code may only contain letters, numbers, and hyphens.',
  );

const listCategoriesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const createCategoryBodySchema = z.object({
  code: categoryCodeSchema,
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(80),
  description: z.string().trim().max(500).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0, 'Sort order cannot be negative.').max(9999).optional(),
  isActive: z.boolean().optional(),
});

const updateCategoryBodySchema = createCategoryBodySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update a category.',
  });

const listIngredientsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(140).optional(),
  categoryId: uuidSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const shelfLifeDaysSchema = z
  .union([
    z
      .number()
      .int('Shelf life must be a whole number of days.')
      .min(1, 'Shelf life must be at least 1 day.')
      .max(3650, 'Shelf life cannot exceed 3650 days.'),
    z.null(),
  ])
  .optional();

const createIngredientBodySchema = z.object({
  code: ingredientCodeSchema,
  name: z.string().trim().min(2, 'Ingredient name must be at least 2 characters.').max(140),
  categoryId: uuidSchema,
  baseUnit: z.nativeEnum(MeasurementUnit, {
    message: 'Base unit must be one of KG, G, L, ML, PCS, or PACK.',
  }),
  currentUnitCost: moneySchema.optional(),
  defaultReorderLevel: quantitySchema.optional(),
  shelfLifeDays: shelfLifeDaysSchema,
  isActive: z.boolean().optional(),
});

const updateIngredientBodySchema = createIngredientBodySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update an ingredient.',
  });

function getRequestMeta(req: Request): AuthRequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

// -----------------------------------------------------------------------------
// Category handlers
// -----------------------------------------------------------------------------

export async function listCategoriesHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listCategoriesQuerySchema.parse(req.query);
  const result = await listCategories(query);
  res.status(200).json(result);
}

export async function createCategoryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const input = createCategoryBodySchema.parse(req.body);
  const category = await createCategory(input, req.auth.id, getRequestMeta(req));
  res.status(201).json({ data: category });
}

export async function updateCategoryHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Category ID must be a valid UUID.');
  }
  const input = updateCategoryBodySchema.parse(req.body);
  const category = await updateCategory(idResult.data, input, req.auth.id, getRequestMeta(req));
  res.status(200).json({ data: category });
}

// -----------------------------------------------------------------------------
// Ingredient handlers
// -----------------------------------------------------------------------------

export async function listIngredientsHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const query = listIngredientsQuerySchema.parse(req.query);
  const result = await listIngredients(query);
  res.status(200).json(result);
}

export async function getIngredientHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Ingredient ID must be a valid UUID.');
  }
  const ingredient = await getIngredientById(idResult.data);
  res.status(200).json({ data: ingredient });
}

export async function createIngredientHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const input = createIngredientBodySchema.parse(req.body);
  const ingredient = await createIngredient(input, req.auth.id, getRequestMeta(req));
  res.status(201).json({ data: ingredient });
}

export async function updateIngredientHandler(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw unauthorizedError();
  const idResult = uuidSchema.safeParse(req.params.id);
  if (!idResult.success) {
    throw badRequestError('Ingredient ID must be a valid UUID.');
  }
  const input = updateIngredientBodySchema.parse(req.body);
  const ingredient = await updateIngredient(idResult.data, input, req.auth.id, getRequestMeta(req));
  res.status(200).json({ data: ingredient });
}
