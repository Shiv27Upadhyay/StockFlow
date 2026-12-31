import { Router } from 'express';
import {
  createOutletHandler,
  listOutletsHandler,
  updateOutletHandler,
} from '../controllers/outletController.js';
import { requireAuth, requirePermission, requireRole } from '../middleware/auth.js';

const outletRoutes = Router();

outletRoutes.get('/', requireAuth, requirePermission('outlets:read'), listOutletsHandler);
outletRoutes.post(
  '/',
  requireAuth,
  requireRole('CENTRAL_ADMIN'),
  requirePermission('outlets:manage'),
  createOutletHandler,
);
outletRoutes.patch(
  '/:id',
  requireAuth,
  requireRole('CENTRAL_ADMIN'),
  requirePermission('outlets:manage'),
  updateOutletHandler,
);

export default outletRoutes;
