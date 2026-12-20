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

export const DEV_JWT_FALLBACK = 'royal-cars-dev-secret-change-in-production';

export interface EnvConfig {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  WEB_ORIGIN: string;
  ADMIN_ORIGIN: string;
  CORS_ORIGINS: string[];
  SUPABASE_URL: string;
  SUPABASE_STORAGE_BUCKET: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  UPLOAD_DIR: string;
  SEED_IMAGES_DIR: string;
  COOKIE_NAME: string;
}

export function buildEnvConfig(
  rawEnv: Record<string, string | undefined> = process.env
): EnvConfig {
  const nodeEnv = (rawEnv.NODE_ENV ?? 'development').trim();
  const isProduction = nodeEnv === 'production';

  const webOrigin = (rawEnv.WEB_ORIGIN ?? '').trim().replace(/\/+$/, '');
  const adminOrigin = (rawEnv.ADMIN_ORIGIN ?? '').trim().replace(/\/+$/, '');

  const rawCors = (rawEnv.CORS_ORIGINS ?? '').trim();
  const combinedOrigins = [
    ...rawCors.split(',').map((s) => s.trim().replace(/\/+$/, '')),
    webOrigin,
    adminOrigin,
  ].filter(Boolean);

  const corsOrigins =
    combinedOrigins.length > 0
      ? Array.from(new Set(combinedOrigins))
      : isProduction
        ? []
        : ['http://localhost:5173', 'http://localhost:5174'];

  const jwtSecret = (rawEnv.JWT_SECRET ?? '').trim();
  const databaseUrl = (rawEnv.DATABASE_URL ?? '').trim();
  const supabaseUrl = (rawEnv.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const supabaseBucket = (rawEnv.SUPABASE_STORAGE_BUCKET ?? 'car-photos').trim();
  const supabaseKey = (rawEnv.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (isProduction) {
    if (!jwtSecret || jwtSecret === DEV_JWT_FALLBACK || jwtSecret.length < 32) {
      throw new Error(
        'JWT_SECRET must be explicitly set to at least 32 characters in production.'
      );
    }
    if (!databaseUrl || !/^postgres(ql)?:\/\//i.test(databaseUrl)) {
      throw new Error(
        'DATABASE_URL must be a valid PostgreSQL connection string in production.'
      );
    }
    if (corsOrigins.length === 0) {
      throw new Error(
        'WEB_ORIGIN / ADMIN_ORIGIN or CORS_ORIGINS must be configured in production.'
      );
    }
    if (!supabaseUrl || !supabaseKey || !supabaseBucket) {
      throw new Error(
        'SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET are required in production.'
      );
    }
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: Number(rawEnv.PORT ?? 4000),
    DATABASE_URL: databaseUrl || 'postgresql://localhost:5432/royal_cars',
    JWT_SECRET: jwtSecret || DEV_JWT_FALLBACK,
    JWT_EXPIRES_IN: (rawEnv.JWT_EXPIRES_IN ?? '7d').trim(),
    WEB_ORIGIN: webOrigin,
    ADMIN_ORIGIN: adminOrigin,
    CORS_ORIGINS: corsOrigins,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_STORAGE_BUCKET: supabaseBucket,
    SUPABASE_SERVICE_ROLE_KEY: supabaseKey,
    UPLOAD_DIR: path.resolve(serverRoot, rawEnv.UPLOAD_DIR ?? './uploads'),
    SEED_IMAGES_DIR: path.resolve(serverRoot, './seed-images'),
    COOKIE_NAME: 'royal_cars_token',
  };
}

export function isSupabaseStorageConfigured(cfg: Pick<EnvConfig, 'SUPABASE_URL' | 'SUPABASE_SERVICE_ROLE_KEY' | 'SUPABASE_STORAGE_BUCKET'> = env): boolean {
  return Boolean(
    cfg.SUPABASE_URL && cfg.SUPABASE_SERVICE_ROLE_KEY && cfg.SUPABASE_STORAGE_BUCKET
  );
}

export const env = buildEnvConfig(process.env);
