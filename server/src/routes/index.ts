import { Router } from 'express';
import auditRoutes from './auditRoutes.js';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import healthRoutes from './healthRoutes.js';
import ingredientRoutes from './ingredientRoutes.js';
import inventoryRoutes from './inventoryRoutes.js';
import outletRoutes from './outletRoutes.js';
import userRoutes from './userRoutes.js';
import wasteRoutes from './wasteRoutes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/outlets', outletRoutes);
apiRouter.use('/ingredients', ingredientRoutes);
apiRouter.use('/inventory', inventoryRoutes);
apiRouter.use('/waste', wasteRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
apiRouter.use('/audit', auditRoutes);
apiRouter.use('/users', userRoutes);

export default apiRouter;
