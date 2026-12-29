import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  loginUser,
  logoutAllSessions,
  logoutSession,
  refreshSession,
} from '../services/authService.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { unauthorizedError } from '../utils/appError.js';
import { clearRefreshCookie, setRefreshCookie } from '../utils/token.js';

const loginSchema = z.object({
  email: z.string().trim().email('A valid email address is required.').max(160),
  password: z.string().min(1, 'Password is required.').max(255),
});

function getRequestMeta(req: Request): AuthRequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

function getRefreshCookie(req: Request): string | undefined {
  const value = req.cookies?.[env.refreshCookieName];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.parse(req.body);
  const session = await loginUser(parsed.email, parsed.password, getRequestMeta(req));

  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);

  res.status(200).json({
    accessToken: session.accessToken,
    tokenType: 'Bearer',
    expiresIn: session.expiresIn,
    user: session.user,
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const rawToken = getRefreshCookie(req);
  if (!rawToken) {
    clearRefreshCookie(res);
    throw unauthorizedError('Refresh token cookie is missing.');
  }

  try {
    const session = await refreshSession(rawToken, getRequestMeta(req));
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);

    res.status(200).json({
      accessToken: session.accessToken,
      tokenType: 'Bearer',
      expiresIn: session.expiresIn,
      user: session.user,
    });
  } catch (err) {
    clearRefreshCookie(res);
    throw err;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  const rawToken = getRefreshCookie(req);
  await logoutSession(rawToken, getRequestMeta(req));
  clearRefreshCookie(res);
  res.status(200).json({ message: 'Logged out successfully.' });
}

export async function logoutAll(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw unauthorizedError();
  }
  const revokedCount = await logoutAllSessions(req.auth.id, getRequestMeta(req));
  clearRefreshCookie(res);
  res.status(200).json({
    message: 'All sessions revoked successfully.',
    revokedSessions: revokedCount,
  });
}

export function me(req: Request, res: Response): void {
  if (!req.auth) {
    throw unauthorizedError();
  }
  res.status(200).json({ user: req.auth });
}
