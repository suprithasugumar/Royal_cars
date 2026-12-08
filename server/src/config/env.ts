import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(serverRoot, '..');

// Load server/.env first, then fallback to root .env
dotenv.config({ path: path.join(serverRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, '.env') });

const corsOriginsRaw =
  process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174';

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT ?? 4000),
  DATABASE_URL: process.env.DATABASE_URL ?? 'file:./dev.db',
  JWT_SECRET:
    process.env.JWT_SECRET ?? 'royal-cars-dev-secret-change-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '7d',
  CORS_ORIGINS: corsOriginsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  UPLOAD_DIR: path.resolve(serverRoot, process.env.UPLOAD_DIR ?? './uploads'),
  SEED_IMAGES_DIR: path.resolve(serverRoot, './seed-images'),
  COOKIE_NAME: 'royal_cars_token',
};
