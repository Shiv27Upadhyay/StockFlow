import { Router } from 'express';
import { getDashboardHandler } from '../controllers/dashboardController.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const dashboardRoutes = Router();

dashboardRoutes.get('/', requireAuth, requirePermission('inventory:read'), getDashboardHandler);

export default dashboardRoutes;
