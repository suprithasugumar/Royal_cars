import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcryptjs';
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
import { createAuthRouter, type AuthStaffRecord, type AuthStore } from '../routes/auth.js';
import { ensureInitialManager, type InitAdminStore } from '../lib/initAdmin.js';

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

  // Unauthenticated account updates must be rejected with 401
  await request(app)
    .patch('/api/auth/email')
    .send({ currentPassword: 'OldPassword123', newEmail: 'new@royalcars.in' })
    .expect(401);

  await request(app)
    .patch('/api/auth/password')
    .send({ currentPassword: 'OldPassword123', newPassword: 'NewPassword123' })
    .expect(401);
});

test('Admin account management enforces CSRF, auth, current password check, duplicate email, password strength, bcrypt, rate limit, and tokenVersion invalidation', async () => {
  const initialPass = 'InitialPass123';
  const records: AuthStaffRecord[] = [
    {
      id: 'staff-manager-1',
      name: 'Balaji N',
      email: 'balaji@royalcars.in',
      phone: '+91 99628 29559',
      role: 'MANAGER',
      passwordHash: await bcrypt.hash(initialPass, 10),
      tokenVersion: 0,
    },
    {
      id: 'staff-user-2',
      name: 'Suresh K',
      email: 'suresh@royalcars.in',
      phone: '+91 99628 29558',
      role: 'STAFF',
      passwordHash: await bcrypt.hash('OtherStaff123', 10),
      tokenVersion: 0,
    },
  ];

  const memoryStore: AuthStore = {
    async findByEmail(email) {
      return records.find((r) => r.email === email.toLowerCase()) ?? null;
    },
    async findById(id) {
      return records.find((r) => r.id === id) ?? null;
    },
    async updateEmailAndBumpTokenVersion(id, email) {
      const rec = records.find((r) => r.id === id);
      if (!rec) throw new Error('Not found');
      rec.email = email.toLowerCase();
      rec.tokenVersion += 1;
      return { ...rec };
    },
    async updatePasswordAndBumpTokenVersion(id, passwordHash) {
      const rec = records.find((r) => r.id === id);
      if (!rec) throw new Error('Not found');
      rec.passwordHash = passwordHash;
      rec.tokenVersion += 1;
      return { ...rec };
    },
  };

  const authApp = express();
  authApp.use(express.json());
  authApp.use(cookieParser());
  authApp.use(
    '/api/auth',
    createAuthRouter(memoryStore, {
      csrf: {
        cookieName: 'royal_cars_token',
        allowedOrigins: ['https://admin-royalcars.pages.dev'],
        isProduction: true,
      },
      accountRateLimitMax: 25,
    })
  );
  authApp.use(errorHandler);

  // 1. Unauthenticated requests -> 401
  await request(authApp)
    .patch('/api/auth/email')
    .send({ currentPassword: initialPass, newEmail: 'new@royalcars.in' })
    .expect(401);
  await request(authApp)
    .patch('/api/auth/password')
    .send({ currentPassword: initialPass, newPassword: 'BetterPassword99' })
    .expect(401);

  // 2. Sign in from two sessions (browserA and staleBrowser)
  const browserA = request.agent(authApp);
  const staleBrowser = request.agent(authApp);
  await browserA
    .post('/api/auth/login')
    .send({ email: 'balaji@royalcars.in', password: initialPass })
    .expect(200);
  await staleBrowser
    .post('/api/auth/login')
    .send({ email: 'balaji@royalcars.in', password: initialPass })
    .expect(200);

  // 3. Missing CSRF origin or X-Requested-With in production -> 403
  await browserA
    .patch('/api/auth/email')
    .send({ currentPassword: initialPass, newEmail: 'updated@royalcars.in' })
    .expect(403);
  await browserA
    .patch('/api/auth/password')
    .set('Origin', 'https://admin-royalcars.pages.dev')
    .send({ currentPassword: initialPass, newPassword: 'BetterPassword99' })
    .expect(403);

  const csrfHeaders = {
    Origin: 'https://admin-royalcars.pages.dev',
    'X-Requested-With': 'fetch',
  };

  // 4. Incorrect current password -> 401 (no mutation)
  await browserA
    .patch('/api/auth/email')
    .set(csrfHeaders)
    .send({ currentPassword: 'WrongPassword1', newEmail: 'updated@royalcars.in' })
    .expect(401);
  await browserA
    .patch('/api/auth/password')
    .set(csrfHeaders)
    .send({ currentPassword: 'WrongPassword1', newPassword: 'BetterPassword99' })
    .expect(401);
  assert.equal(records[0].tokenVersion, 0);

  // 5. Duplicate email -> 409
  await browserA
    .patch('/api/auth/email')
    .set(csrfHeaders)
    .send({ currentPassword: initialPass, newEmail: 'suresh@royalcars.in' })
    .expect(409);
  assert.equal(records[0].email, 'balaji@royalcars.in');

  // 6. Weak / identical new passwords -> 400
  for (const badPassword of ['short1', 'OnlyLettersNoDigits', '123456789012', initialPass]) {
    await browserA
      .patch('/api/auth/password')
      .set(csrfHeaders)
      .send({ currentPassword: initialPass, newPassword: badPassword })
      .expect(400);
  }
  assert.equal(records[0].tokenVersion, 0);

  // 7. Successful email change bumps tokenVersion, rotates cookie, invalidates staleBrowser
  const emailRes = await browserA
    .patch('/api/auth/email')
    .set(csrfHeaders)
    .send({ currentPassword: initialPass, newEmail: 'Balaji.New@RoyalCars.in' })
    .expect(200);
  assert.equal(emailRes.body.staff.email, 'balaji.new@royalcars.in');
  assert.equal(emailRes.body.staff.passwordHash, undefined);
  assert.equal(records[0].tokenVersion, 1);

  // Older token (tokenVersion 0) is rejected immediately
  await staleBrowser.get('/api/auth/me').expect(401);
  // Active browser keeps working with updated email
  const meAfterEmail = await browserA.get('/api/auth/me').expect(200);
  assert.equal(meAfterEmail.body.staff.email, 'balaji.new@royalcars.in');

  // Old email cannot sign in; new email can sign in
  await request(authApp)
    .post('/api/auth/login')
    .send({ email: 'balaji@royalcars.in', password: initialPass })
    .expect(401);
  const secondSession = request.agent(authApp);
  await secondSession
    .post('/api/auth/login')
    .send({ email: 'balaji.new@royalcars.in', password: initialPass })
    .expect(200);

  // 8. Successful password change hashes with bcrypt, bumps tokenVersion, invalidates secondSession
  const nextPass = 'RotatedPass2026!';
  await browserA
    .patch('/api/auth/password')
    .set(csrfHeaders)
    .send({ currentPassword: initialPass, newPassword: nextPass })
    .expect(200);
  assert.equal(records[0].tokenVersion, 2);
  assert.notEqual(records[0].passwordHash, nextPass);
  assert.equal(await bcrypt.compare(nextPass, records[0].passwordHash), true);

  // secondSession (tokenVersion 1) is now invalidated; browserA remains authenticated
  await secondSession.get('/api/auth/me').expect(401);
  await browserA.get('/api/auth/me').expect(200);

  // Old password rejected, new password accepted
  await request(authApp)
    .post('/api/auth/login')
    .send({ email: 'balaji.new@royalcars.in', password: initialPass })
    .expect(401);
  await request(authApp)
    .post('/api/auth/login')
    .send({ email: 'balaji.new@royalcars.in', password: nextPass })
    .expect(200);

  // 9. Account rate limit check on a tight threshold
  const tightApp = express();
  tightApp.use(express.json());
  tightApp.use(cookieParser());
  tightApp.use(
    '/api/auth',
    createAuthRouter(memoryStore, {
      csrf: {
        cookieName: 'royal_cars_token',
        allowedOrigins: ['https://admin-royalcars.pages.dev'],
        isProduction: false,
      },
      accountRateLimitMax: 2,
    })
  );
  tightApp.use(errorHandler);

  const tightAgent = request.agent(tightApp);
  await tightAgent
    .post('/api/auth/login')
    .send({ email: 'balaji.new@royalcars.in', password: nextPass })
    .expect(200);
  await tightAgent
    .patch('/api/auth/password')
    .send({ currentPassword: 'Wrong1', newPassword: 'ValidPass123' })
    .expect(401);
  await tightAgent
    .patch('/api/auth/password')
    .send({ currentPassword: 'Wrong1', newPassword: 'ValidPass123' })
    .expect(401);
  await tightAgent
    .patch('/api/auth/password')
    .send({ currentPassword: 'Wrong1', newPassword: 'ValidPass123' })
    .expect(429);
});

test('ensureInitialManager creates initial MANAGER once non-destructively with bcrypt & tokenVersion=0', async () => {
  const staffRows: Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    passwordHash: string;
    role: string;
    tokenVersion: number;
  }> = [];
  let hasSettings = false;
  let createCalls = 0;

  const store: InitAdminStore = {
    async findExistingManager() {
      const m = staffRows.find((s) => s.role === 'MANAGER');
      return m ? { id: m.id, email: m.email } : null;
    },
    async findByEmail(email) {
      const found = staffRows.find((s) => s.email === email);
      return found ? { id: found.id, email: found.email, role: found.role } : null;
    },
    async createManager(data) {
      createCalls += 1;
      const row = { id: `mgr-${createCalls}`, ...data };
      staffRows.push(row);
      return { id: row.id, email: row.email };
    },
    async ensureDefaultShowroomSettings() {
      if (hasSettings) return false;
      hasSettings = true;
      return true;
    },
  };

  // Fails when env credentials are missing
  await assert.rejects(
    () => ensureInitialManager(store, { rawEmail: '', rawPassword: '', nodeEnv: 'production' }),
    /Missing SEED_ADMIN_EMAIL/
  );

  // Fails weak password in production
  await assert.rejects(
    () =>
      ensureInitialManager(store, {
        rawEmail: 'Balaji@RoyalCars.in',
        rawPassword: 'short',
        nodeEnv: 'production',
      }),
    /at least 10 characters/
  );
  await assert.rejects(
    () =>
      ensureInitialManager(store, {
        rawEmail: 'Balaji@RoyalCars.in',
        rawPassword: 'onlyletterspassword',
        nodeEnv: 'production',
      }),
    /letter and one number/
  );
  assert.equal(staffRows.length, 0);

  // Creates initial MANAGER when none exists
  const firstRun = await ensureInitialManager(store, {
    rawEmail: 'Balaji@RoyalCars.in',
    rawPassword: 'StrongInitPassword9',
    nodeEnv: 'production',
  });
  assert.equal(firstRun.created, true);
  assert.equal(firstRun.reason, 'created');
  assert.equal(firstRun.email, 'balaji@royalcars.in');
  assert.equal(firstRun.settingsInitialized, true);
  assert.equal(staffRows.length, 1);
  assert.equal(staffRows[0].role, 'MANAGER');
  assert.equal(staffRows[0].tokenVersion, 0);
  assert.equal(
    await bcrypt.compare('StrongInitPassword9', staffRows[0].passwordHash),
    true
  );

  const originalHash = staffRows[0].passwordHash;

  // Second run skips cleanly and NEVER overwrites existing manager or password or settings
  const secondRun = await ensureInitialManager(store, {
    rawEmail: 'other@royalcars.in',
    rawPassword: 'DifferentPassword99',
    nodeEnv: 'production',
  });
  assert.equal(secondRun.created, false);
  assert.equal(secondRun.reason, 'manager_exists');
  assert.equal(secondRun.email, 'balaji@royalcars.in');
  assert.equal(secondRun.settingsInitialized, false);
  assert.equal(staffRows.length, 1);
  assert.equal(staffRows[0].passwordHash, originalHash);
  assert.equal(createCalls, 1);

  // Never overwrites if email already exists on a STAFF row
  staffRows.length = 0;
  staffRows.push({
    id: 'staff-1',
    name: 'Staff',
    email: 'staff@royalcars.in',
    phone: '+91 99628 00001',
    passwordHash: 'existing-hash',
    role: 'STAFF',
    tokenVersion: 3,
  });
  const duplicateEmailRun = await ensureInitialManager(store, {
    rawEmail: 'staff@royalcars.in',
    rawPassword: 'StrongInitPassword9',
    nodeEnv: 'production',
  });
  assert.equal(duplicateEmailRun.created, false);
  assert.equal(duplicateEmailRun.reason, 'email_exists');
  assert.equal(staffRows.length, 1);
  assert.equal(staffRows[0].passwordHash, 'existing-hash');
});
