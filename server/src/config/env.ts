import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolves to stockflow/ from both server/src/config and server/dist/config.
const projectRoot = path.resolve(__dirname, '../../../');

// Load .env.local first, then .env as fallback.
// override: false ensures host-provided environment variables always take precedence.
for (const filename of ['.env.local', '.env']) {
  const filePath = path.join(projectRoot, filename);
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath, override: false });
  }
}

type SameSiteMode = 'lax' | 'strict' | 'none';

function parseSameSite(raw: string | undefined): SameSiteMode {
  const value = (raw ?? 'lax').trim().toLowerCase();
  if (value === 'strict' || value === 'none' || value === 'lax') {
    return value;
  }
  return 'lax';
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const cookieSameSite = parseSameSite(process.env.COOKIE_SAME_SITE);
const cookieSecure =
  process.env.COOKIE_SECURE !== undefined
    ? process.env.COOKIE_SECURE.toLowerCase() === 'true'
    : nodeEnv === 'production' || cookieSameSite === 'none';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databaseUrlConfigured: Boolean(process.env.DATABASE_URL),
  databaseUrlUnpooledConfigured: Boolean(process.env.DATABASE_URL_UNPOOLED),

  // Authentication & session settings (no hardcoded secrets)
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  refreshTokenTtlDays: Math.max(1, Number(process.env.REFRESH_TOKEN_TTL_DAYS) || 7),
  refreshCookieName: process.env.REFRESH_COOKIE_NAME?.trim() || 'sf_refresh_token',
  cookieSecure,
  cookieSameSite,
  cookieDomain: process.env.COOKIE_DOMAIN?.trim() || undefined,

  // Rate limiting for auth endpoints
  loginRateLimitWindowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  loginRateLimitMax: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
} as const;
