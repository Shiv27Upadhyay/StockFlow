import { Router } from 'express';
import { login, logout, logoutAll, me, refresh } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { loginRateLimiter, refreshRateLimiter } from '../middleware/rateLimit.js';

const authRoutes = Router();

authRoutes.post('/login', loginRateLimiter, login);
authRoutes.post('/refresh', refreshRateLimiter, refresh);
authRoutes.post('/logout', logout);
authRoutes.post('/logout-all', requireAuth, logoutAll);
authRoutes.get('/me', requireAuth, me);

export default authRoutes;
