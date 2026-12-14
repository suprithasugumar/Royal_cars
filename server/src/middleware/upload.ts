import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ffmpegStatic from 'ffmpeg-static';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

export const PHOTO_VARIANT_WIDTHS = [400, 800, 1200] as const;
export const SPIN_VARIANT_WIDTHS = [800, 1600] as const;

export const carPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per photo
    files: 30,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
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

export const spinFrameUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per frame
    files: 48,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new HttpError(
          400,
          `Unsupported spin frame type "${file.mimetype}". Allowed: JPEG, PNG, WebP, AVIF.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const spinVideoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 80 * 1024 * 1024, // 80 MB walkaround video
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype)) {
      cb(
        new HttpError(
          400,
          `Unsupported video type "${file.mimetype}". Allowed: MP4, MOV, WebM.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const modelGlbUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB GLB 3D model
    files: 1,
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
 * Generates 800px and 1600px WebP variants for a 360° spin frame.
 */
export async function processAndSaveSpinFrame(
  buffer: Buffer
): Promise<{ url: string; urlSmall: string }> {
  await fs.promises.mkdir(env.UPLOAD_DIR, { recursive: true });
  const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const baseName = `spin-${unique}`;

  try {
    await Promise.all(
      SPIN_VARIANT_WIDTHS.map(async (width) => {
        const fileName = `${baseName}-${width}w.webp`;
        const outPath = path.join(env.UPLOAD_DIR, fileName);
        await sharp(buffer)
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toFile(outPath);
      })
    );
  } catch (err) {
    await Promise.all(
      SPIN_VARIANT_WIDTHS.map((width) =>
        fs.promises
          .unlink(path.join(env.UPLOAD_DIR, `${baseName}-${width}w.webp`))
          .catch(() => undefined)
      )
    );
    throw new HttpError(400, 'Invalid or unreadable spin frame image', err);
  }

  return {
    url: `/uploads/${baseName}-1600w.webp`,
    urlSmall: `/uploads/${baseName}-800w.webp`,
  };
}

function runCommandWithStderr(
  bin: string,
  args: string[]
): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, stderr });
    });
  });
}

function parseFfmpegDurationSeconds(stderr: string): number {
  const match = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  const hrs = Number(match[1]);
  const mins = Number(match[2]);
  const secs = Number(match[3]);
  return hrs * 3600 + mins * 60 + secs;
}

/**
 * Extracts 36 walkaround frames from an uploaded video via bundled ffmpeg-static
 * and converts each into 800px + 1600px WebP variants.
 */
export async function extractSpinFramesFromVideo(
  videoBuffer: Buffer
): Promise<Array<{ url: string; urlSmall: string }>> {
  const rawFfmpeg = ffmpegStatic as unknown as
    | string
    | { default?: string }
    | null;
  const ffmpegPath =
    typeof rawFfmpeg === 'string' ? rawFfmpeg : rawFfmpeg?.default ?? null;
  if (!ffmpegPath) {
    throw new HttpError(500, 'ffmpeg binary is unavailable on this server');
  }

  const workDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), 'royal-cars-spin-')
  );
  const inputPath = path.join(workDir, 'walkaround.mp4');
  const savedFrames: Array<{ url: string; urlSmall: string }> = [];

  try {
    await fs.promises.writeFile(inputPath, videoBuffer);

    // Probe duration first
    const probe = await runCommandWithStderr(ffmpegPath, ['-i', inputPath]);
    const durationSec = parseFfmpegDurationSeconds(probe.stderr);
    const fps = durationSec > 0 ? Math.max(0.25, 36 / durationSec) : 3;

    const framePattern = path.join(workDir, 'frame-%03d.png');
    const extract = await runCommandWithStderr(ffmpegPath, [
      '-y',
      '-i',
      inputPath,
      '-vf',
      `fps=${fps.toFixed(4)},scale=1600:-2:flags=lanczos`,
      '-frames:v',
      '36',
      framePattern,
    ]);

    if (extract.code !== 0) {
      throw new HttpError(400, 'Could not extract frames from uploaded video');
    }

    const extractedFiles = (await fs.promises.readdir(workDir))
      .filter((f) => /^frame-\d+\.png$/.test(f))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    if (extractedFiles.length === 0) {
      throw new HttpError(400, 'Uploaded video yielded zero video frames');
    }

    // Read extracted frames; if short clip (< 36 frames), sample/pad evenly to 36 frames
    const frameBuffers = await Promise.all(
      extractedFiles.map((file) => fs.promises.readFile(path.join(workDir, file)))
    );

    const targetBuffers: Buffer[] = [];
    for (let i = 0; i < 36; i++) {
      const srcIdx = Math.min(
        frameBuffers.length - 1,
        Math.floor((i * frameBuffers.length) / 36)
      );
      targetBuffers.push(frameBuffers[srcIdx]);
    }

    for (const buf of targetBuffers) {
      const saved = await processAndSaveSpinFrame(buf);
      savedFrames.push(saved);
    }

    return savedFrames;
  } catch (err) {
    await Promise.all(
      savedFrames.flatMap((f) => [
        safeDeleteUploadedFile(f.url),
        safeDeleteUploadedFile(f.urlSmall),
      ])
    );
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'Walkaround video processing failed', err);
  } finally {
    await fs.promises
      .rm(workDir, { recursive: true, force: true })
      .catch(() => undefined);
  }
}

/**
 * Validates binary GLB magic bytes (`glTF` + version 2) and saves under /uploads.
 */
export async function validateAndSaveGlbModel(buffer: Buffer): Promise<string> {
  if (buffer.length < 12) {
    throw new HttpError(400, 'Invalid GLB file: file too small');
  }
  const magic = buffer.subarray(0, 4).toString('ascii');
  if (magic !== 'glTF') {
    throw new HttpError(
      400,
      'Invalid GLB file: missing glTF binary magic header'
    );
  }
  const version = buffer.readUInt32LE(4);
  if (version !== 2) {
    throw new HttpError(
      400,
      `Unsupported glTF binary version ${version}; expected version 2`
    );
  }

  await fs.promises.mkdir(env.UPLOAD_DIR, { recursive: true });
  const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const filename = `model-${unique}.glb`;
  await fs.promises.writeFile(path.join(env.UPLOAD_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

/**
 * Safely deletes an uploaded file (and any 400w/800w/1200w/1600w sibling variants) under /uploads.
 * Never touches /seed-images or paths outside UPLOAD_DIR.
 */
export async function safeDeleteUploadedFile(
  url: string | null | undefined
): Promise<void> {
  if (!url || !url.startsWith('/uploads/')) {
    return;
  }
  const filename = path.basename(url);
  const fullPath = path.resolve(env.UPLOAD_DIR, filename);
  if (!fullPath.startsWith(env.UPLOAD_DIR)) {
    return;
  }

  const targets = new Set<string>([fullPath]);
  const variantMatch = filename.match(/^(.*)-(400|800|1200|1600)w\.webp$/);
  if (variantMatch) {
    const baseName = variantMatch[1];
    for (const width of [400, 800, 1200, 1600]) {
      targets.add(path.resolve(env.UPLOAD_DIR, `${baseName}-${width}w.webp`));
    }
  }

  await Promise.all(
    Array.from(targets).map(async (target) => {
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
