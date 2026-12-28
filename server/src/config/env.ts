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

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databaseUrlConfigured: Boolean(process.env.DATABASE_URL),
  databaseUrlUnpooledConfigured: Boolean(process.env.DATABASE_URL_UNPOOLED),
} as const;
