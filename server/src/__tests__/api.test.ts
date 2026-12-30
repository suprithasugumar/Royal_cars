import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import test, { after, before } from 'node:test';
import bcrypt from 'bcryptjs';
import rawFfmpeg from 'ffmpeg-static';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { safeDeleteUploadedFile } from '../middleware/upload.js';

const execFileAsync = promisify(execFile);
const ffmpegBin =
  typeof rawFfmpeg === 'string'
    ? rawFfmpeg
    : (rawFfmpeg as unknown as { default?: string })?.default ?? null;

interface CarDto {
  id: string;
  model: string;
  price: number;
  formattedPrice: string;
  boardType: string;
  fuelType: string;
  featured: boolean;
  status: string;
  soldAt: string | null;
  photos: Array<{ id: string; url: string; position: number }>;
}

interface EnquiryDto {
  id: string;
  status: string;
}

const TEST_ADMIN_EMAIL =
  process.env.SEED_ADMIN_EMAIL?.trim() || 'balaji@royalcars.in';
const TEST_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD?.trim();
if (!TEST_ADMIN_PASSWORD) {
  throw new Error(
    'SEED_ADMIN_PASSWORD must be set in environment when running PostgreSQL integration tests (api.test.ts).'
  );
}

const app = createApp();
const agent = request.agent(app);

let createdCarId: string | null = null;
const createdEnquiryIds: string[] = [];
const createdStaffEmails: string[] = [];

before(async () => {
  const settings = await prisma.showroomSettings.findUnique({ where: { id: 1 } });
  assert.ok(settings, 'Seeded ShowroomSettings (id=1) must exist before running tests');
});

after(async () => {
  if (createdCarId) {
    const [photos, spinFrames, car] = await Promise.all([
      prisma.carPhoto.findMany({ where: { carId: createdCarId } }),
      prisma.carSpinFrame.findMany({ where: { carId: createdCarId } }),
      prisma.car.findUnique({ where: { id: createdCarId }, select: { modelGlbUrl: true } }),
    ]);
    await prisma.car.deleteMany({ where: { id: createdCarId } });
    for (const p of photos) {
      await safeDeleteUploadedFile(p.url);
    }
    for (const sf of spinFrames) {
      await safeDeleteUploadedFile(sf.url);
    }
    await safeDeleteUploadedFile(car?.modelGlbUrl);
  }
  if (createdEnquiryIds.length > 0) {
    await prisma.enquiry.deleteMany({ where: { id: { in: createdEnquiryIds } } });
  }
  if (createdStaffEmails.length > 0) {
    await prisma.staff.deleteMany({ where: { email: { in: createdStaffEmails } } });
  }
  await prisma.showroomSettings.update({
    where: { id: 1 },
    data: { autoHideSoldDays: 30 },
  });
  await prisma.$disconnect();
});

test('GET /api/health returns ok and CORS blocks disallowed origins', async () => {
  const res = await request(app).get('/api/health').expect(200);
  assert.equal(res.body.ok, true);

  await request(app)
    .get('/api/cars')
    .set('Origin', 'https://evil.example.com')
    .expect(403);
});

test('Public GET /api/cars covers every filter, sort, pagination, and SQL-injection safety', async () => {
  const allRes = await request(app).get('/api/cars?limit=20').expect(200);
  const allCars = allRes.body.data as CarDto[];
  assert.equal(allCars.length, 10);
  assert.equal(allRes.body.pagination.total, 10);
  assert.ok(allCars.every((c) => c.boardType === 'T_BOARD'));

  const dzire = allCars.find((c) => c.model === 'Dzire Tour S');
  assert.ok(dzire);
  assert.equal(dzire.formattedPrice, '₹5,85,000');
  assert.equal(dzire.boardType, 'T_BOARD');

  // brand, fuel, featured, search
  const marutiRes = await request(app).get('/api/cars?brand=Maruti').expect(200);
  assert.ok((marutiRes.body.data as CarDto[]).length >= 2);

  const cngRes = await request(app).get('/api/cars?fuel=CNG').expect(200);
  const cngData = cngRes.body.data as CarDto[];
  assert.ok(cngData.length >= 2);
  assert.ok(cngData.every((c) => c.fuelType.includes('CNG')));

  const featuredRes = await request(app).get('/api/cars?featured=true').expect(200);
  assert.ok((featuredRes.body.data as CarDto[]).every((c) => c.featured === true));

  const searchRes = await request(app).get('/api/cars?search=Innova').expect(200);
  assert.ok((searchRes.body.data as CarDto[]).length >= 2);

  // Pagination
  const page2Res = await request(app).get('/api/cars?page=2&limit=4').expect(200);
  assert.equal((page2Res.body.data as CarDto[]).length, 4);
  assert.equal(page2Res.body.pagination.page, 2);

  // SQL injection string in search is safely parameterized
  const sqliRes = await request(app)
    .get(`/api/cars?search=${encodeURIComponent("' OR 1=1 --")}`)
    .expect(200);
  assert.equal((sqliRes.body.data as CarDto[]).length, 0);

  const tBoardRes = await request(app)
    .get('/api/cars?boardType=T_BOARD&status=AVAILABLE')
    .expect(200);
  assert.ok(
    (tBoardRes.body.data as CarDto[]).every(
      (c) => c.boardType === 'T_BOARD' && c.status === 'AVAILABLE'
    )
  );

  // Reject non-T_BOARD filter on public API
  await request(app).get('/api/cars?boardType=OWN').expect(400);

  const budgetRes = await request(app)
    .get('/api/cars?budgetMin=600000&budgetMax=800000')
    .expect(200);
  assert.ok(
    (budgetRes.body.data as CarDto[]).every(
      (c) => c.price >= 600000 && c.price <= 800000
    )
  );

  const sortedRes = await request(app)
    .get('/api/cars?status=AVAILABLE&sort=price_asc&limit=20')
    .expect(200);
  const prices = (sortedRes.body.data as CarDto[]).map((c) => c.price);
  assert.deepEqual(
    prices,
    [...prices].sort((a, b) => a - b)
  );

  // Petrol + CNG exact match and partial Petrol / CNG containment match
  const petrolCngRes = await request(app)
    .get(`/api/cars?fuel=${encodeURIComponent('Petrol+CNG')}&limit=20`)
    .expect(200);
  const petrolCngCars = petrolCngRes.body.data as CarDto[];
  assert.ok(petrolCngCars.length >= 2, 'Should have at least 2 seeded Petrol+CNG cars');
  assert.ok(petrolCngCars.every((c) => c.fuelType === 'Petrol+CNG'));

  const petrolMatches = (
    await request(app).get('/api/cars?fuel=Petrol&limit=20').expect(200)
  ).body.data as CarDto[];
  assert.ok(petrolMatches.some((c) => c.fuelType === 'Petrol+CNG'));

  const cngMatches = (
    await request(app).get('/api/cars?fuel=CNG&limit=20').expect(200)
  ).body.data as CarDto[];
  assert.ok(cngMatches.some((c) => c.fuelType === 'Petrol+CNG'));
  assert.ok(cngMatches.every((c) => c.fuelType.includes('CNG')));
});

test('GET /api/cars/:id returns car, ordered photos, spinFrames, 2-4 similar cars, and 404 for missing id', async () => {
  await request(app).get('/api/cars/nonexistent-car-id-999').expect(404);

  const listRes = await request(app).get('/api/cars?featured=true&limit=6').expect(200);
  const dzire = (listRes.body.data as CarDto[]).find((c) => c.model.includes('Dzire'));
  const targetId = dzire ? dzire.id : (listRes.body.data as CarDto[])[0].id;

  const detailRes = await request(app).get(`/api/cars/${targetId}`).expect(200);
  assert.equal(detailRes.body.data.id, targetId);
  assert.ok(detailRes.body.data.photos.length >= 1);
  if (dzire) {
    assert.equal(detailRes.body.data.spinFrames.length, 36);
    assert.equal(detailRes.body.data.spinFrameCount, 36);
  }
  assert.ok(
    detailRes.body.similarCars.length >= 2 &&
      detailRes.body.similarCars.length <= 4
  );
  assert.ok(
    (detailRes.body.similarCars as CarDto[]).every((c) => c.status === 'AVAILABLE')
  );
});

test('GET /api/brands and GET /api/settings/public return expected showroom metadata', async () => {
  const brandsRes = await request(app).get('/api/brands').expect(200);
  const brands = brandsRes.body.data as Array<{ brand: string; count: number }>;
  assert.ok(Array.isArray(brands));
  assert.ok(brands.some((b) => b.brand === 'Maruti Suzuki'));

  const settingsRes = await request(app).get('/api/settings/public').expect(200);
  assert.equal(settingsRes.body.data.dealershipName, 'Royal Cars');
  assert.equal(settingsRes.body.data.contactPerson, 'Balaji N');
  assert.equal(settingsRes.body.data.phone, '+91 99628 29559');
  assert.equal(settingsRes.body.data.mapUrl, 'https://maps.app.goo.gl/wtjFFQJAoXJ7vwGF6');
  assert.match(settingsRes.body.data.address, /Senthil Nagar, Kolathur, Chennai/);
});

test('POST /api/enquiries and POST /api/sell-requests enforce Indian mobile validation', async () => {
  // Too short / invalid Indian starting digit
  await request(app)
    .post('/api/enquiries')
    .send({ type: 'TEST_DRIVE', name: 'Test User', phone: '12345678' })
    .expect(400);

  await request(app)
    .post('/api/enquiries')
    .send({ type: 'CALLBACK', name: 'Test User', phone: '5551234567' })
    .expect(400);

  await request(app)
    .post('/api/enquiries')
    .send({
      type: 'TEST_DRIVE',
      name: 'Test User',
      phone: '9962829559',
      carId: 'missing-car-id',
    })
    .expect(404);

  const enqRes = await request(app)
    .post('/api/enquiries')
    .send({
      type: 'CALLBACK',
      name: 'Vigneshwaran K',
      phone: '+91 99628 11223',
      message: 'Call after 5 PM',
    })
    .expect(201);
  createdEnquiryIds.push(enqRes.body.data.id);
  assert.equal(enqRes.body.data.status, 'NEW');

  // Reject OWN board sell requests
  await request(app)
    .post('/api/sell-requests')
    .send({
      brandModel: 'Maruti WagonR VXi',
      registrationYear: 2021,
      boardType: 'OWN',
      fuelType: 'Petrol',
      kmDriven: 32000,
      registrationNumber: 'tn 05 aa 1234',
      ownerName: 'Dinesh Babu',
      mobile: '9962812345',
      localityAndExpectedPrice: 'Kolathur, ₹4,80,000',
    })
    .expect(400);

  const sellRes = await request(app)
    .post('/api/sell-requests')
    .send({
      brandModel: 'Maruti Dzire Tour S',
      registrationYear: 2021,
      boardType: 'T_BOARD',
      fuelType: 'CNG',
      kmDriven: 52000,
      registrationNumber: 'tn 05 aa 1234',
      ownerName: 'Dinesh Babu',
      mobile: '9962812345',
      localityAndExpectedPrice: 'Senthil Nagar, ₹4,80,000',
    })
    .expect(201);
  createdEnquiryIds.push(sellRes.body.data.enquiry.id);
  assert.equal(sellRes.body.data.sellRequest.registrationNumber, 'TN 05 AA 1234');
  assert.equal(sellRes.body.data.sellRequest.boardType, 'T_BOARD');
  assert.equal(sellRes.body.data.enquiry.type, 'SELL_CAR');
});

test('Admin auth, RBAC (STAFF 403), CRUD, uploads (5MB/mime), enquiries, and autoHideSoldDays', async () => {
  // Unauthenticated admin access rejected
  await request(app).get('/api/admin/stats').expect(401);

  // Wrong password rejected
  await agent
    .post('/api/auth/login')
    .send({ email: 'balaji@royalcars.in', password: 'WrongPassword!' })
    .expect(401);

  // Valid login sets httpOnly cookie & does not leak passwordHash
  const loginRes = await agent
    .post('/api/auth/login')
    .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD, rememberMe: true })
    .expect(200);
  assert.equal(loginRes.body.staff.email, TEST_ADMIN_EMAIL);
  assert.equal(loginRes.body.staff.name, 'Balaji N');
  assert.equal(loginRes.body.staff.passwordHash, undefined);
  const setCookie = loginRes.headers['set-cookie'];
  assert.ok(setCookie && setCookie.some((c: string) => c.includes('HttpOnly') && c.includes('Max-Age')));

  // Session cookie when rememberMe=false omits Max-Age
  const sessionAgent = request.agent(app);
  const sessionLoginRes = await sessionAgent
    .post('/api/auth/login')
    .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD, rememberMe: false })
    .expect(200);
  const sessionCookie = sessionLoginRes.headers['set-cookie'];
  assert.ok(sessionCookie && sessionCookie.some((c: string) => c.includes('HttpOnly') && !c.includes('Max-Age')));

  // /auth/me works and does not expose passwordHash
  const meRes = await agent.get('/api/auth/me').expect(200);
  assert.equal(meRes.body.staff.role, 'MANAGER');
  assert.equal(meRes.body.staff.passwordHash, undefined);

  // /admin/stats
  const statsRes = await agent.get('/api/admin/stats').expect(200);
  assert.equal(statsRes.body.data.totalCars, 10);
  assert.equal(statsRes.body.data.enquiriesLast7Days.length, 7);

  // Reject non-integer price
  await agent
    .post('/api/admin/cars')
    .send({
      title: '2022 Hyundai i20 Sportz',
      brand: 'Hyundai',
      model: 'Aura CNG',
      year: 2022,
      price: 785000.75,
      kmDriven: 24500,
      fuelType: 'CNG',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 05 EN 9988',
    })
    .expect(400);

  // Reject OWN board on admin create
  await agent
    .post('/api/admin/cars')
    .send({
      title: '2022 Hyundai Aura SX',
      brand: 'Hyundai',
      model: 'Aura SX',
      year: 2022,
      price: 785000,
      kmDriven: 24500,
      fuelType: 'CNG',
      transmission: 'Manual',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 05 EN 9987',
    })
    .expect(400);

  // Create car with integer price (T-Board)
  const createRes = await agent
    .post('/api/admin/cars')
    .send({
      title: '2022 Hyundai Aura CNG',
      brand: 'Hyundai',
      model: 'Aura CNG',
      year: 2022,
      price: 785000,
      kmDriven: 24500,
      fuelType: 'CNG',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 05 EN 9988',
      description: 'Test vehicle',
      featured: false,
      status: 'AVAILABLE',
    })
    .expect(201);
  createdCarId = createRes.body.data.id;
  assert.equal(createRes.body.data.boardType, 'T_BOARD');
  assert.equal(createRes.body.data.formattedPrice, '₹7,85,000');

  // Reject non-image upload
  await agent
    .post(`/api/admin/cars/${createdCarId}/photos`)
    .attach('photos', Buffer.from('not an image'), {
      filename: 'malicious.txt',
      contentType: 'text/plain',
    })
    .expect(400);

  // Reject oversized (>5MB) image upload
  const over5Mb = Buffer.alloc(5 * 1024 * 1024 + 1024, 0);
  await agent
    .post(`/api/admin/cars/${createdCarId}/photos`)
    .attach('photos', over5Mb, {
      filename: 'huge.png',
      contentType: 'image/png',
    })
    .expect(400);

  // Upload 2 valid PNG photos processed by sharp into 400w/800w/1200w WebP variants
  const validPng = await sharp({
    create: {
      width: 120,
      height: 90,
      channels: 3,
      background: { r: 0, g: 32, b: 70 },
    },
  })
    .png()
    .toBuffer();
  const uploadRes = await agent
    .post(`/api/admin/cars/${createdCarId}/photos`)
    .attach('photos', validPng, { filename: 'front.png', contentType: 'image/png' })
    .attach('photos', validPng, { filename: 'rear.png', contentType: 'image/png' })
    .expect(201);
  assert.equal(uploadRes.body.data.length, 2);
  const [p1, p2] = uploadRes.body.data as Array<{ id: string; url: string; position: number }>;
  assert.equal(p1.position, 0);
  assert.equal(p2.position, 1);
  assert.match(p1.url, /-800w\.webp$/);

  for (const width of [400, 800, 1200]) {
    const variantName = path.basename(p1.url).replace('-800w.webp', `-${width}w.webp`);
    assert.ok(fs.existsSync(path.join(env.UPLOAD_DIR, variantName)), `Missing ${variantName}`);
  }

  // Reorder photos
  const reorderRes = await agent
    .patch(`/api/admin/cars/${createdCarId}/photos/order`)
    .send({ photoIds: [p2.id, p1.id] })
    .expect(200);
  assert.equal(reorderRes.body.data[0].id, p2.id);
  assert.equal(reorderRes.body.data[0].position, 0);

  // Delete one photo and verify all variants are removed
  await agent
    .delete(`/api/admin/cars/${createdCarId}/photos/${p1.id}`)
    .expect(200);
  for (const width of [400, 800, 1200]) {
    const variantName = path.basename(p1.url).replace('-800w.webp', `-${width}w.webp`);
    assert.ok(!fs.existsSync(path.join(env.UPLOAD_DIR, variantName)), `${variantName} should be deleted`);
  }

  // Toggle status to SOLD
  const soldRes = await agent
    .patch(`/api/admin/cars/${createdCarId}/status`)
    .send({ status: 'SOLD' })
    .expect(200);
  assert.equal(soldRes.body.data.status, 'SOLD');
  assert.ok(soldRes.body.data.soldAt);

  // autoHideSoldDays: set to 3 days -> 5-day-old Etios GD is hidden from public /cars, remains in admin
  const currentSettings = (await agent.get('/api/admin/settings').expect(200))
    .body.data;
  await agent
    .put('/api/admin/settings')
    .send({ ...currentSettings, autoHideSoldDays: 3 })
    .expect(200);

  const afterHideRes = await request(app)
    .get('/api/cars?status=SOLD&limit=20')
    .expect(200);
  assert.ok(
    !(afterHideRes.body.data as CarDto[]).some((c) => c.model === 'Etios GD'),
    'Etios GD sold 5 days ago should be hidden from public /cars when autoHideSoldDays=3'
  );
  const adminCarsRes = await agent
    .get('/api/admin/cars?status=SOLD&limit=20')
    .expect(200);
  assert.ok(
    (adminCarsRes.body.data as CarDto[]).some((c) => c.model === 'Etios GD'),
    'Etios GD should still remain visible in admin inventory'
  );

  // Restore autoHideSoldDays=30
  await agent
    .put('/api/admin/settings')
    .send({ ...currentSettings, autoHideSoldDays: 30 })
    .expect(200);

  // STAFF role RBAC check: gets 403 on delete-car, bulk-delete, and settings
  const staffEmail = `staff-qa-${Date.now()}@royalcars.in`;
  createdStaffEmails.push(staffEmail);
  await prisma.staff.create({
    data: {
      name: 'QA Staff',
      email: staffEmail,
      phone: '+91 99628 11111',
      passwordHash: await bcrypt.hash('StaffPass123!', 10),
      role: 'STAFF',
    },
  });
  const staffAgent = request.agent(app);
  await staffAgent
    .post('/api/auth/login')
    .send({ email: staffEmail, password: 'StaffPass123!' })
    .expect(200);

  await staffAgent.get('/api/admin/cars').expect(200);
  await staffAgent.delete(`/api/admin/cars/${createdCarId}`).expect(403);
  await staffAgent
    .post('/api/admin/cars/bulk-delete')
    .send({ ids: [createdCarId] })
    .expect(403);
  await staffAgent.get('/api/admin/settings').expect(403);
  await staffAgent
    .put('/api/admin/settings')
    .send(currentSettings)
    .expect(403);

  // STAFF role can still update their own email and password
  const updatedStaffEmail = `staff-qa-updated-${Date.now()}@royalcars.in`;
  createdStaffEmails.push(updatedStaffEmail);
  await staffAgent
    .patch('/api/auth/email')
    .send({ currentPassword: 'StaffPass123!', newEmail: updatedStaffEmail })
    .expect(200);
  await staffAgent
    .patch('/api/auth/password')
    .send({ currentPassword: 'StaffPass123!', newPassword: 'StaffNewPass456!' })
    .expect(200);
  await request(app)
    .post('/api/auth/login')
    .send({ email: updatedStaffEmail, password: 'StaffNewPass456!' })
    .expect(200);

  // Admin enquiries filter & mark contacted
  const enqList = await agent
    .get('/api/admin/enquiries?filter=new')
    .expect(200);
  assert.ok((enqList.body.data as EnquiryDto[]).every((e) => e.status === 'NEW'));
  if (createdEnquiryIds[0]) {
    const patchEnq = await agent
      .patch(`/api/admin/enquiries/${createdEnquiryIds[0]}`)
      .send({ status: 'CONTACTED' })
      .expect(200);
    assert.equal(patchEnq.body.data.status, 'CONTACTED');
  }

  // Manager bulk status & bulk delete test car
  await agent
    .patch('/api/admin/cars/bulk-status')
    .send({ ids: [createdCarId], status: 'AVAILABLE' })
    .expect(200);

  await agent
    .post('/api/admin/cars/bulk-delete')
    .send({ ids: [createdCarId] })
    .expect(200);
  createdCarId = null;

  // Logout clears session
  await agent.post('/api/auth/logout').expect(200);
  await agent.get('/api/auth/me').expect(401);
});

test('11th rapid public POST is rate-limited (429)', async () => {
  const rateApp = createApp();
  const tempIds: string[] = [];

  for (let i = 1; i <= 10; i++) {
    const res = await request(rateApp)
      .post('/api/enquiries')
      .send({
        type: 'CALLBACK',
        name: `Rate Limit Test ${i}`,
        phone: '+91 99628 29559',
      })
      .expect(201);
    tempIds.push(res.body.data.id);
  }

  // 11th rapid POST must be rate-limited
  await request(rateApp)
    .post('/api/enquiries')
    .send({
      type: 'CALLBACK',
      name: 'Rate Limit Test 11',
      phone: '+91 99628 29559',
    })
    .expect(429);

  if (tempIds.length > 0) {
    await prisma.enquiry.deleteMany({ where: { id: { in: tempIds } } });
  }
});

test('Admin Petrol+CNG CRUD, 360 spin frames, video extraction, and GLB model endpoints work end-to-end', async () => {
  const adminAgent = request.agent(app);
  await adminAgent
    .post('/api/auth/login')
    .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD })
    .expect(200);

  // Create a Petrol + CNG car
  const createRes = await adminAgent
    .post('/api/admin/cars')
    .send({
      title: '2023 Maruti Ertiga Tour M CNG',
      brand: 'Maruti Suzuki',
      model: 'Ertiga Tour M',
      year: 2023,
      price: 945000,
      kmDriven: 18500,
      fuelType: 'Petrol + CNG',
      transmission: 'Manual',
      owners: '1st',
      registrationNumber: 'TN 05 ZX 7788',
      fcValidTill: 'Oct 2027',
      permitValidTill: 'Oct 2028',
      insuranceValidTill: 'Dec 2026',
      description: 'Factory fitted S-CNG T-Board cab.',
      status: 'AVAILABLE',
    })
    .expect(201);

  const testCarId = createRes.body.data.id as string;
  assert.equal(createRes.body.data.fuelType, 'Petrol+CNG');

  // Filter admin cars by fuel=Petrol+CNG
  const adminFuelRes = await adminAgent
    .get(`/api/admin/cars?fuel=${encodeURIComponent('Petrol+CNG')}`)
    .expect(200);
  assert.ok((adminFuelRes.body.data as CarDto[]).some((c) => c.id === testCarId));

  // Upload 2 spin frames
  const spinImg = await sharp({
    create: {
      width: 160,
      height: 120,
      channels: 3,
      background: { r: 255, g: 200, b: 63 },
    },
  })
    .png()
    .toBuffer();

  const spinUploadRes = await adminAgent
    .post(`/api/admin/cars/${testCarId}/spin-frames`)
    .attach('frames', spinImg, { filename: 'frame-01.png', contentType: 'image/png' })
    .attach('frames', spinImg, { filename: 'frame-02.png', contentType: 'image/png' })
    .expect(201);

  const uploadedFrames = spinUploadRes.body.data as Array<{
    id: string;
    index: number;
    url: string;
    urlSmall: string;
  }>;
  assert.equal(uploadedFrames.length, 2);
  assert.match(uploadedFrames[0].url, /-1600w\.webp$/);
  assert.match(uploadedFrames[0].urlSmall, /-800w\.webp$/);

  // Reorder spin frames
  const reorderSpinRes = await adminAgent
    .patch(`/api/admin/cars/${testCarId}/spin-frames/order`)
    .send({ frameIds: [uploadedFrames[1].id, uploadedFrames[0].id] })
    .expect(200);
  assert.equal(reorderSpinRes.body.data[0].id, uploadedFrames[1].id);
  assert.equal(reorderSpinRes.body.data[0].index, 0);

  // Synthesize tiny 1s MP4 using ffmpeg-static and verify walkaround video extraction -> 36 frames
  if (ffmpegBin && fs.existsSync(ffmpegBin)) {
    const tmpMp4 = path.join(os.tmpdir(), `rc-test-spin-${Date.now()}.mp4`);
    try {
      await execFileAsync(ffmpegBin, [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=0x002046:s=320x240:r=12:d=1.2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        tmpMp4,
      ]);
      const mp4Buffer = fs.readFileSync(tmpMp4);
      const videoRes = await adminAgent
        .post(`/api/admin/cars/${testCarId}/spin-video`)
        .attach('video', mp4Buffer, { filename: 'walkaround.mp4', contentType: 'video/mp4' })
        .expect(201);
      assert.equal((videoRes.body.data as unknown[]).length, 36);
    } finally {
      if (fs.existsSync(tmpMp4)) fs.unlinkSync(tmpMp4);
    }
  }

  // Reject invalid non-GLB binary file
  await adminAgent
    .post(`/api/admin/cars/${testCarId}/model`)
    .attach('model', Buffer.from('NOT-A-GLB-FILE-HEADER'), {
      filename: 'fake.glb',
      contentType: 'model/gltf-binary',
    })
    .expect(400);

  // Upload valid GLB v2 binary buffer (glTF magic 0x46546C67, version 2, length 12)
  const validGlb = Buffer.alloc(12);
  validGlb.write('glTF', 0, 'ascii');
  validGlb.writeUInt32LE(2, 4);
  validGlb.writeUInt32LE(12, 8);
  const glbRes = await adminAgent
    .post(`/api/admin/cars/${testCarId}/model`)
    .attach('model', validGlb, {
      filename: 'car.glb',
      contentType: 'model/gltf-binary',
    })
    .expect(201);
  assert.match(glbRes.body.data.modelGlbUrl, /^\/uploads\/.*\.glb$/);

  // Verify public GET /api/cars/:id returns spinFrames and modelGlbUrl
  const publicCarRes = await request(app).get(`/api/cars/${testCarId}`).expect(200);
  assert.equal(publicCarRes.body.data.modelGlbUrl, glbRes.body.data.modelGlbUrl);
  assert.ok(publicCarRes.body.data.spinFrames.length >= 2);

  // Clean up spin frames, model, and test car
  await adminAgent.delete(`/api/admin/cars/${testCarId}/spin-frames`).expect(200);
  await adminAgent.delete(`/api/admin/cars/${testCarId}/model`).expect(200);
  await adminAgent.delete(`/api/admin/cars/${testCarId}`).expect(200);
  await adminAgent.post('/api/auth/logout').expect(200);
});
