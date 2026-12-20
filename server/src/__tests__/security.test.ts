import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../app.js';
import { buildEnvConfig, DEV_JWT_FALLBACK } from '../config/env.js';
import { HttpError, errorHandler } from '../lib/errors.js';
import {
  extractSupabaseObjectPath,
  setStorageBucketFactoryForTests,
} from '../lib/storage.js';
import {
  getAuthCookieOptions,
  getClearCookieOptions,
} from '../middleware/auth.js';
import { createCsrfProtection } from '../middleware/csrf.js';
import {
  processAndSaveCarPhoto,
  processAndSaveSpinFrame,
  safeDeleteUploadedFile,
  validateAndSaveGlbModel,
} from '../middleware/upload.js';

test('buildEnvConfig enforces strict secrets & config in production', () => {
  const validProdEnv = {
    NODE_ENV: 'production',
    PORT: '10000',
    DATABASE_URL: 'postgresql://user:pass@ep-cool-host.neon.tech/royal_cars?sslmode=require',
    JWT_SECRET: '0123456789abcdef0123456789abcdef_strong_secret',
    WEB_ORIGIN: 'https://royalcars.pages.dev/',
    ADMIN_ORIGIN: 'https://admin-royalcars.pages.dev',
    SUPABASE_URL: 'https://demo.supabase.co/',
    SUPABASE_STORAGE_BUCKET: 'car-photos',
    SUPABASE_SERVICE_ROLE_KEY: 'sb-service-role-key-secret',
  };

  const parsed = buildEnvConfig(validProdEnv);
  assert.equal(parsed.PORT, 10000);
  assert.deepEqual(parsed.CORS_ORIGINS, [
    'https://royalcars.pages.dev',
    'https://admin-royalcars.pages.dev',
  ]);
  assert.equal(parsed.SUPABASE_URL, 'https://demo.supabase.co');

  // Missing or dev-fallback JWT_SECRET fails fast in production
  assert.throws(() => buildEnvConfig({ ...validProdEnv, JWT_SECRET: '' }), /JWT_SECRET/);
  assert.throws(
    () => buildEnvConfig({ ...validProdEnv, JWT_SECRET: DEV_JWT_FALLBACK }),
    /JWT_SECRET/
  );
  assert.throws(
    () => buildEnvConfig({ ...validProdEnv, JWT_SECRET: 'short-secret' }),
    /JWT_SECRET/
  );

  // SQLite or empty DATABASE_URL fails in production
  assert.throws(
    () => buildEnvConfig({ ...validProdEnv, DATABASE_URL: 'file:./dev.db' }),
    /PostgreSQL/
  );

  // Missing frontend origins fail in production
  assert.throws(
    () =>
      buildEnvConfig({
        ...validProdEnv,
        WEB_ORIGIN: '',
        ADMIN_ORIGIN: '',
        CORS_ORIGINS: '',
      }),
    /WEB_ORIGIN/
  );

  // Missing Supabase storage vars fail in production
  assert.throws(
    () => buildEnvConfig({ ...validProdEnv, SUPABASE_SERVICE_ROLE_KEY: '' }),
    /SUPABASE_URL/
  );
});

test('Auth cookie options adapt cleanly between development and cross-origin production', () => {
  const devOpts = getAuthCookieOptions(true, 'development');
  assert.equal(devOpts.httpOnly, true);
  assert.equal(devOpts.sameSite, 'lax');
  assert.equal(devOpts.secure, false);
  assert.ok(devOpts.maxAge && devOpts.maxAge > 0);

  const prodOpts = getAuthCookieOptions(true, 'production');
  assert.equal(prodOpts.httpOnly, true);
  assert.equal(prodOpts.sameSite, 'none');
  assert.equal(prodOpts.secure, true);

  const clearProdOpts = getClearCookieOptions('production');
  assert.equal(clearProdOpts.httpOnly, true);
  assert.equal(clearProdOpts.sameSite, 'none');
  assert.equal(clearProdOpts.secure, true);
});

test('CSRF protection blocks disallowed cross-site cookie writes while permitting allowed origins & Bearer requests', async () => {
  const testApp = express();
  testApp.use(cookieParser());
  testApp.use(
    createCsrfProtection({
      cookieName: 'royal_cars_token',
      allowedOrigins: ['https://admin-royalcars.pages.dev'],
      isProduction: true,
    })
  );
  testApp.post('/write', (_req, res) => res.json({ ok: true }));
  testApp.get('/read', (_req, res) => res.json({ ok: true }));
  testApp.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'unexpected' });
  });
  void errorHandler;

  // Disallowed Origin with session cookie -> 403
  await request(testApp)
    .post('/write')
    .set('Cookie', 'royal_cars_token=fake-jwt')
    .set('Origin', 'https://evil.example.com')
    .set('X-Requested-With', 'fetch')
    .expect(403);

  // Missing Origin + Referer in production with session cookie -> 403
  await request(testApp)
    .post('/write')
    .set('Cookie', 'royal_cars_token=fake-jwt')
    .set('X-Requested-With', 'fetch')
    .expect(403);

  // Missing X-Requested-With header in production with session cookie -> 403
  await request(testApp)
    .post('/write')
    .set('Cookie', 'royal_cars_token=fake-jwt')
    .set('Origin', 'https://admin-royalcars.pages.dev')
    .expect(403);

  // Allowed Origin + X-Requested-With -> 200
  await request(testApp)
    .post('/write')
    .set('Cookie', 'royal_cars_token=fake-jwt')
    .set('Origin', 'https://admin-royalcars.pages.dev')
    .set('X-Requested-With', 'fetch')
    .expect(200);

  // Safe GET even with disallowed Origin + cookie -> 200
  await request(testApp)
    .get('/read')
    .set('Cookie', 'royal_cars_token=fake-jwt')
    .set('Origin', 'https://evil.example.com')
    .expect(200);

  // Bearer token client (no cookie) -> 200
  await request(testApp)
    .post('/write')
    .set('Authorization', 'Bearer token-value')
    .expect(200);
});

test('Supabase cloud media adapter uploads WebP variants/GLB and deletes sibling variants cleanly', async () => {
  const store = new Map<string, { contentType: string; size: number }>();

  setStorageBucketFactoryForTests((bucket) => ({
    upload: async (objectPath, data, opts) => {
      store.set(objectPath, { contentType: opts.contentType, size: data.length });
      return { error: null };
    },
    remove: async (paths) => {
      for (const p of paths) store.delete(p);
      return { error: null };
    },
    getPublicUrl: (objectPath) => ({
      data: {
        publicUrl: `https://demo.supabase.co/storage/v1/object/public/${bucket}/${objectPath}`,
      },
    }),
  }));

  try {
    // Reject spoofed non-image buffer
    await assert.rejects(
      () => processAndSaveCarPhoto(Buffer.from('not-an-image-bytes')),
      (err: unknown) => err instanceof HttpError && err.statusCode === 400
    );

    const png = await sharp({
      create: {
        width: 120,
        height: 90,
        channels: 3,
        background: { r: 0, g: 32, b: 70 },
      },
    })
      .png()
      .toBuffer();

    const photoUrl = await processAndSaveCarPhoto(png);
    assert.match(
      photoUrl,
      /^https:\/\/demo\.supabase\.co\/storage\/v1\/object\/public\/car-photos\/cars\/car-.*-800w\.webp$/
    );
    assert.equal(store.size, 3); // 400w, 800w, 1200w

    const extracted = extractSupabaseObjectPath(photoUrl, 'car-photos');
    assert.ok(extracted?.startsWith('cars/car-'));

    await safeDeleteUploadedFile(photoUrl);
    assert.equal(store.size, 0);

    // 360 Spin frames (800w + 1600w)
    const spin = await processAndSaveSpinFrame(png);
    assert.match(spin.url, /-1600w\.webp$/);
    assert.match(spin.urlSmall, /-800w\.webp$/);
    assert.equal(store.size, 2);
    await safeDeleteUploadedFile(spin.url);
    assert.equal(store.size, 0);

    // GLB binary magic validation & cloud upload
    await assert.rejects(
      () => validateAndSaveGlbModel(Buffer.from('bad-glb-payload')),
      (err: unknown) => err instanceof HttpError && err.statusCode === 400
    );
    const glb = Buffer.alloc(12);
    glb.write('glTF', 0, 'ascii');
    glb.writeUInt32LE(2, 4);
    glb.writeUInt32LE(12, 8);
    const glbUrl = await validateAndSaveGlbModel(glb);
    assert.match(glbUrl, /^https:\/\/demo\.supabase\.co\/storage\/v1\/object\/public\/car-photos\/cars\/model-.*\.glb$/);
    assert.equal(store.size, 1);
    await safeDeleteUploadedFile(glbUrl);
    assert.equal(store.size, 0);
  } finally {
    setStorageBucketFactoryForTests(null);
  }
});

test('Express HTTP layer enforces health, CORS, 401 auth guard, and Zod request validation without DB', async () => {
  const app = createApp();

  const health = await request(app).get('/api/health').expect(200);
  assert.equal(health.body.ok, true);

  await request(app)
    .get('/api/cars')
    .set('Origin', 'https://evil.example.com')
    .expect(403);

  await request(app).get('/api/admin/stats').expect(401);

  await request(app)
    .post('/api/enquiries')
    .send({ type: 'CALLBACK', name: 'Test', phone: '123456' })
    .expect(400);

  await request(app)
    .post('/api/sell-requests')
    .send({
      brandModel: 'Maruti WagonR',
      registrationYear: 2021,
      boardType: 'OWN',
      fuelType: 'Petrol',
      kmDriven: 25000,
      registrationNumber: 'TN 05 AB 1234',
      ownerName: 'Test Owner',
      mobile: '9962829559',
      localityAndExpectedPrice: 'Kolathur, 4L',
    })
    .expect(400);
});
