import { Router } from 'express';
import {
  createInventoryHandler,
  getInventoryCarryoverHandler,
  getInventoryHandler,
  listInventoryByOutletDateHandler,
  listInventoryHandler,
  updateInventoryHandler,
} from '../controllers/inventoryController.js';
import { requireAuth, requireOutletAccess, requirePermission } from '../middleware/auth.js';

const inventoryRoutes = Router();

// Static / nested routes must come before /:id
inventoryRoutes.get(
  '/carryover',
  requireAuth,
  requirePermission('inventory:read'),
  getInventoryCarryoverHandler,
);
inventoryRoutes.get(
  '/outlet/:outletId/date/:logDate',
  requireAuth,
  requirePermission('inventory:read'),
  listInventoryByOutletDateHandler,
);

inventoryRoutes.get(
  '/',
  requireAuth,
  requirePermission('inventory:read'),
  listInventoryHandler,
);
inventoryRoutes.get(
  '/:id',
  requireAuth,
  requirePermission('inventory:read'),
  getInventoryHandler,
);
inventoryRoutes.post(
  '/',
  requireAuth,
  requirePermission('inventory:write'),
  requireOutletAccess(),
  createInventoryHandler,
);
inventoryRoutes.patch(
  '/:id',
  requireAuth,
  requirePermission('inventory:write'),
  updateInventoryHandler,
);

export default inventoryRoutes;
