import { Router } from 'express';
import {
  createCategoryHandler,
  createIngredientHandler,
  getIngredientHandler,
  listCategoriesHandler,
  listIngredientsHandler,
  updateCategoryHandler,
  updateIngredientHandler,
} from '../controllers/ingredientController.js';
import { requireAuth, requirePermission, requireRole } from '../middleware/auth.js';

const ingredientRoutes = Router();

// Categories (must be registered before /:id)
ingredientRoutes.get(
  '/categories',
  requireAuth,
  requirePermission('ingredients:read'),
  listCategoriesHandler,
);
ingredientRoutes.post(
  '/categories',
  requireAuth,
  requireRole('CENTRAL_ADMIN'),
  requirePermission('ingredients:manage'),
  createCategoryHandler,
);
ingredientRoutes.patch(
  '/categories/:id',
  requireAuth,
  requireRole('CENTRAL_ADMIN'),
  requirePermission('ingredients:manage'),
  updateCategoryHandler,
);

// Ingredients
ingredientRoutes.get(
  '/',
  requireAuth,
  requirePermission('ingredients:read'),
  listIngredientsHandler,
);
ingredientRoutes.get(
  '/:id',
  requireAuth,
  requirePermission('ingredients:read'),
  getIngredientHandler,
);
ingredientRoutes.post(
  '/',
  requireAuth,
  requireRole('CENTRAL_ADMIN'),
  requirePermission('ingredients:manage'),
  createIngredientHandler,
);
ingredientRoutes.patch(
  '/:id',
  requireAuth,
  requireRole('CENTRAL_ADMIN'),
  requirePermission('ingredients:manage'),
  updateIngredientHandler,
);

export default ingredientRoutes;
