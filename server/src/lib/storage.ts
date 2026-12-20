import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseStorageConfigured } from '../config/env.js';
import { HttpError } from '../lib/errors.js';

export interface StorageSaveInput {
  fileName: string;
  buffer: Buffer;
  contentType: string;
}

export interface StorageBucketApi {
  upload: (
    objectPath: string,
    data: Buffer,
    options: { contentType: string; cacheControl?: string; upsert?: boolean }
  ) => Promise<{ error: { message: string } | null }>;
  remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
  getPublicUrl: (objectPath: string) => { data: { publicUrl: string } };
}

let cachedClient: SupabaseClient | null = null;
let overrideBucketFactory: ((bucket: string) => StorageBucketApi) | null = null;

/**
 * Allows automated tests to inject an in-memory/mock Supabase storage bucket adapter.
 */
export function setStorageBucketFactoryForTests(
  factory: ((bucket: string) => StorageBucketApi) | null
): void {
  overrideBucketFactory = factory;
}

function getSupabaseBucket(bucketName: string): StorageBucketApi {
  if (overrideBucketFactory) {
    return overrideBucketFactory(bucketName);
  }
  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient.storage.from(bucketName);
}

export function buildStorageObjectPath(fileName: string): string {
  const safeBase = path.basename(fileName);
  return `cars/${safeBase}`;
}

export function expandSiblingVariantNames(fileName: string): string[] {
  const baseFile = path.basename(fileName);
  const targets = new Set<string>([baseFile]);
  const variantMatch = baseFile.match(/^(.*)-(400|800|1200|1600)w\.webp$/);
  if (variantMatch) {
    const prefix = variantMatch[1];
    for (const width of [400, 800, 1200, 1600]) {
      targets.add(`${prefix}-${width}w.webp`);
    }
  }
  return Array.from(targets);
}

export function extractSupabaseObjectPath(
  url: string,
  bucketName: string = env.SUPABASE_STORAGE_BUCKET
): string | null {
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rawObjectPath = url.slice(idx + marker.length).split('?')[0] ?? '';
  const cleaned = decodeURIComponent(rawObjectPath).replace(/^\/+/, '');
  return cleaned || null;
}

/**
 * Saves processed media bytes either to Supabase Storage (cloud/production)
 * or local UPLOAD_DIR (offline dev/test fallback when Supabase env vars are unset).
 */
export async function saveMediaObject({
  fileName,
  buffer,
  contentType,
}: StorageSaveInput): Promise<string> {
  const safeFileName = path.basename(fileName);

  if (isSupabaseStorageConfigured() || overrideBucketFactory) {
    const objectPath = buildStorageObjectPath(safeFileName);
    const bucket = getSupabaseBucket(env.SUPABASE_STORAGE_BUCKET);
    const { error } = await bucket.upload(objectPath, buffer, {
      contentType,
      cacheControl: '31536000',
      upsert: false,
    });
    if (error) {
      throw new HttpError(502, `Cloud storage upload failed: ${error.message}`);
    }
    const { data } = bucket.getPublicUrl(objectPath);
    return data.publicUrl;
  }

  if (env.NODE_ENV === 'production') {
    throw new HttpError(
      500,
      'Supabase Storage must be configured in production.'
    );
  }

  await fs.promises.mkdir(env.UPLOAD_DIR, { recursive: true });
  const outPath = path.resolve(env.UPLOAD_DIR, safeFileName);
  if (!outPath.startsWith(env.UPLOAD_DIR)) {
    throw new HttpError(400, 'Invalid media filename');
  }
  await fs.promises.writeFile(outPath, buffer);
  return `/uploads/${safeFileName}`;
}

/**
 * Deletes an uploaded photo/spin frame/GLB asset (plus 400w/800w/1200w/1600w sibling variants)
 * from Supabase Storage or local UPLOAD_DIR. Ignores `/seed-images` or external non-bucket URLs.
 */
export async function deleteMediaObjectsByUrl(
  url: string | null | undefined
): Promise<void> {
  if (!url) return;

  // Cloud Supabase Storage public URL
  const supaPath = extractSupabaseObjectPath(url);
  if (supaPath && (isSupabaseStorageConfigured() || overrideBucketFactory)) {
    const dirPrefix = supaPath.includes('/')
      ? `${supaPath.slice(0, supaPath.lastIndexOf('/'))}/`
      : '';
    const siblingPaths = expandSiblingVariantNames(supaPath).map(
      (name) => `${dirPrefix}${name}`
    );
    const bucket = getSupabaseBucket(env.SUPABASE_STORAGE_BUCKET);
    const { error } = await bucket.remove(siblingPaths);
    if (error) {
      console.warn(
        `Failed to delete Supabase storage objects (${siblingPaths.join(', ')}):`,
        error.message
      );
    }
    return;
  }

  // Local /uploads fallback
  if (!url.startsWith('/uploads/')) {
    return;
  }

  const fileName = path.basename(url);
  const fullPath = path.resolve(env.UPLOAD_DIR, fileName);
  if (!fullPath.startsWith(env.UPLOAD_DIR)) {
    return;
  }

  const targetPaths = expandSiblingVariantNames(fileName).map((name) =>
    path.resolve(env.UPLOAD_DIR, name)
  );

  await Promise.all(
    targetPaths.map(async (target) => {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          await fs.promises.unlink(target);
          return;
        } catch (err: unknown) {
          const code = (err as NodeJS.ErrnoException).code;
          if (code === 'ENOENT') return;
          if ((code === 'EPERM' || code === 'EBUSY') && attempt < 3) {
            await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
            continue;
          }
          console.warn(`Failed to unlink uploaded file ${target}:`, err);
          return;
        }
      }
    })
  );
}
