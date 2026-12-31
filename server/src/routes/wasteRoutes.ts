import { Router } from 'express';
import {
  createWasteEventHandler,
  getWasteEventHandler,
  getWasteSummaryHandler,
  listWasteEventsHandler,
  listWasteReasonsHandler,
  updateWasteEventHandler,
  voidWasteEventHandler,
} from '../controllers/wasteController.js';
import { requireAuth, requireOutletAccess, requirePermission } from '../middleware/auth.js';

const wasteRoutes = Router();

// Static routes must precede /:id
wasteRoutes.get(
  '/reasons',
  requireAuth,
  requirePermission('waste:read'),
  listWasteReasonsHandler,
);
wasteRoutes.get(
  '/summary',
  requireAuth,
  requirePermission('waste:read'),
  getWasteSummaryHandler,
);

wasteRoutes.get(
  '/',
  requireAuth,
  requirePermission('waste:read'),
  listWasteEventsHandler,
);
wasteRoutes.get(
  '/:id',
  requireAuth,
  requirePermission('waste:read'),
  getWasteEventHandler,
);
wasteRoutes.post(
  '/',
  requireAuth,
  requirePermission('waste:create'),
  requireOutletAccess(),
  createWasteEventHandler,
);
wasteRoutes.patch(
  '/:id',
  requireAuth,
  requirePermission('waste:create'),
  updateWasteEventHandler,
);
wasteRoutes.post(
  '/:id/void',
  requireAuth,
  requirePermission('waste:void'),
  voidWasteEventHandler,
);

export default wasteRoutes;
