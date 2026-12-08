import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const PHOTO_VARIANT_WIDTHS = [400, 800, 1200] as const;

export const carPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per photo
    files: 30,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new HttpError(
          400,
          `Unsupported file type "${file.mimetype}". Allowed: JPEG, PNG, WebP, AVIF.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

/**
 * Generates 400px, 800px, and 1200px WebP variants in UPLOAD_DIR using sharp.
 * Returns the primary 800w URL (`/uploads/car-<id>-800w.webp`).
 */
export async function processAndSaveCarPhoto(buffer: Buffer): Promise<string> {
  await fs.promises.mkdir(env.UPLOAD_DIR, { recursive: true });
  const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const baseName = `car-${unique}`;

  try {
    await Promise.all(
      PHOTO_VARIANT_WIDTHS.map(async (width) => {
        const fileName = `${baseName}-${width}w.webp`;
        const outPath = path.join(env.UPLOAD_DIR, fileName);
        await sharp(buffer)
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toFile(outPath);
      })
    );
  } catch (err) {
    // Clean up any partial files written before failure
    await Promise.all(
      PHOTO_VARIANT_WIDTHS.map((width) =>
        fs.promises
          .unlink(path.join(env.UPLOAD_DIR, `${baseName}-${width}w.webp`))
          .catch(() => undefined)
      )
    );
    throw new HttpError(400, 'Invalid or unreadable image file', err);
  }

  return `/uploads/${baseName}-800w.webp`;
}

/**
 * Safely deletes an uploaded file (and any 400w/800w/1200w sibling variants) under /uploads.
 * Never touches /seed-images or paths outside UPLOAD_DIR.
 */
export async function safeDeleteUploadedFile(url: string): Promise<void> {
  if (!url.startsWith('/uploads/')) {
    return;
  }
  const filename = path.basename(url);
  const fullPath = path.resolve(env.UPLOAD_DIR, filename);
  if (!fullPath.startsWith(env.UPLOAD_DIR)) {
    return;
  }

  const targets = new Set<string>([fullPath]);
  const variantMatch = filename.match(/^(.*)-(400|800|1200)w\.webp$/);
  if (variantMatch) {
    const baseName = variantMatch[1];
    for (const width of PHOTO_VARIANT_WIDTHS) {
      targets.add(path.resolve(env.UPLOAD_DIR, `${baseName}-${width}w.webp`));
    }
  }

  await Promise.all(
    Array.from(targets).map((target) =>
      fs.promises.unlink(target).catch((err: unknown) => {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          console.warn(`Failed to unlink uploaded file ${target}:`, err);
        }
      })
    )
  );
}
