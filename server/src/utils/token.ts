import crypto from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AccessTokenPayload } from '../types/auth.js';
import { AppError, unauthorizedError } from './appError.js';

const TOKEN_ISSUER = 'stockflow-api';
const TOKEN_AUDIENCE = 'stockflow-client';
const MIN_SECRET_LENGTH = 32;
export const REFRESH_COOKIE_PATH = '/api/auth';

function getAccessSecret(): string {
  const secret = env.jwtAccessSecret;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new AppError(
      500,
      'Configuration Error',
      'JWT_ACCESS_SECRET is missing or too short (minimum 32 characters required).',
    );
  }
  return secret;
}

export function signAccessToken(payload: Pick<AccessTokenPayload, 'sub' | 'role'>): {
  token: string;
  expiresIn: string;
} {
  const secret = getAccessSecret();
  const options: SignOptions = {
    algorithm: 'HS256',
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    expiresIn: env.jwtAccessExpiresIn as SignOptions['expiresIn'],
  };
  const token = jwt.sign(
    {
      sub: payload.sub,
      role: payload.role,
    },
    secret,
    options,
  );
  return { token, expiresIn: env.jwtAccessExpiresIn };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const secret = getAccessSecret();
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.role !== 'string'
    ) {
      throw unauthorizedError('Invalid access token.');
    }
    return decoded as AccessTokenPayload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof jwt.TokenExpiredError) {
      throw unauthorizedError('Access token has expired.');
    }
    throw unauthorizedError('Invalid access token.');
  }
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function getRefreshTokenExpiry(): Date {
  return new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}

function buildRefreshCookieOptions(expires?: Date): CookieOptions {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: REFRESH_COOKIE_PATH,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
    ...(expires ? { expires } : {}),
  };
}

export function setRefreshCookie(res: Response, rawToken: string, expiresAt: Date): void {
  res.cookie(env.refreshCookieName, rawToken, buildRefreshCookieOptions(expiresAt));
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(env.refreshCookieName, buildRefreshCookieOptions());
}
