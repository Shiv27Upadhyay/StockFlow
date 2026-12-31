import { Router } from 'express';
import {
  createUserHandler,
  getUserHandler,
  listRolesHandler,
  listUsersHandler,
  updateUserHandler,
  updateUserStatusHandler,
} from '../controllers/userController.js';
import { requireAuth, requirePermission, requireRole } from '../middleware/auth.js';

const userRoutes = Router();

const adminOnly = [requireAuth, requireRole('CENTRAL_ADMIN'), requirePermission('users:manage')];

userRoutes.get('/roles', ...adminOnly, listRolesHandler);
userRoutes.get('/', ...adminOnly, listUsersHandler);
userRoutes.get('/:id', ...adminOnly, getUserHandler);
userRoutes.post('/', ...adminOnly, createUserHandler);
userRoutes.patch('/:id', ...adminOnly, updateUserHandler);
userRoutes.patch('/:id/status', ...adminOnly, updateUserStatusHandler);

export default userRoutes;
