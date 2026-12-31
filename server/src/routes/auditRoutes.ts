import { Router } from 'express';
import {
  getAuditByIdHandler,
  getAuditSummaryHandler,
  listAuditHandler,
} from '../controllers/auditController.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const auditRoutes = Router();

// Strictly read-only: audit logs are immutable (no POST/PATCH/DELETE endpoints).
auditRoutes.get('/summary', requireAuth, requirePermission('audit:read'), getAuditSummaryHandler);
auditRoutes.get('/', requireAuth, requirePermission('audit:read'), listAuditHandler);
auditRoutes.get('/:id', requireAuth, requirePermission('audit:read'), getAuditByIdHandler);

export default auditRoutes;
