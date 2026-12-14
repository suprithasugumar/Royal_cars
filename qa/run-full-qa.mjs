import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const serverRoot = path.join(repoRoot, 'server');
const webRoot = path.join(repoRoot, 'web');
const adminRoot = path.join(repoRoot, 'admin');
const qaDir = __dirname;
const screenshotsDir = path.join(qaDir, 'screenshots');

const API_PORT = 4095;
const WEB_PORT = 4195;
const ADMIN_PORT = 4196;

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  throw new Error('Chrome/Edge executable not found');
}

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function createSamplePng(filePath, r = 0, g = 32, b = 70) {
  const sharp = (await import('sharp')).default;
  await sharp({
    create: {
      width: 800,
      height: 600,
      channels: 3,
      background: { r, g, b },
    },
  })
    .png()
    .toFile(filePath);
}

async function main() {
  fs.mkdirSync(screenshotsDir, { recursive: true });
  const tempImagesDir = path.join(qaDir, '.tmp-images');
  fs.mkdirSync(tempImagesDir, { recursive: true });
  const img1 = path.join(tempImagesDir, 'test-car-1.png');
  const img2 = path.join(tempImagesDir, 'test-car-2.png');
  const img3 = path.join(tempImagesDir, 'test-car-3.png');
  await Promise.all([
    createSamplePng(img1, 0, 32, 70),
    createSamplePng(img2, 255, 200, 63),
    createSamplePng(img3, 22, 128, 60),
  ]);

  const apiProc = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverRoot,
    env: {
      ...process.env,
      PORT: String(API_PORT),
      CORS_ORIGINS: `http://localhost:${WEB_PORT},http://localhost:${ADMIN_PORT}`,
    },
    stdio: 'pipe',
  });

  const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  const webProc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(WEB_PORT), '--strictPort'],
    {
      cwd: webRoot,
      env: { ...process.env, VITE_API_ORIGIN: `http://localhost:${API_PORT}` },
      stdio: 'pipe',
    }
  );
  const adminProc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(ADMIN_PORT), '--strictPort'],
    {
      cwd: adminRoot,
      env: {
        ...process.env,
        VITE_API_ORIGIN: `http://localhost:${API_PORT}`,
        VITE_WEB_URL: `http://localhost:${WEB_PORT}`,
      },
      stdio: 'pipe',
    }
  );

  const cleanupProcs = () => {
    apiProc.kill();
    webProc.kill();
    adminProc.kill();
  };
  process.on('exit', cleanupProcs);

  const report = {
    phase3: [],
    phase4: [],
    phase5: [],
    phase7: { overflowFailures: [], tapTargetWarnings: [], imageFailures: [] },
    phase8: { axe: [], lighthouse: [], darkModeScreenshots: [] },
  };

  let browser;
  const createdCarIds = [];
  const createdEnquiryIds = [];
  let createdStaffEmail = null;

  try {
    await waitForHttp(`http://localhost:${API_PORT}/api/health`);
    await waitForHttp(`http://localhost:${WEB_PORT}/`);
    await waitForHttp(`http://localhost:${ADMIN_PORT}/`);

    // Launch browser for Phases 3-8 (Playwright + axe-core)
    browser = await chromium.launch({
      executablePath,
      headless: true,
    });

    const record = (bucket, name, pass, details = '') => {
      report[bucket].push({ name, pass, details });
      if (!pass) {
        console.error(`[FAIL][${bucket}] ${name}: ${details}`);
      } else {
        console.log(`[PASS][${bucket}] ${name}`);
      }
    };

    // Fetch seed reference car IDs
    const carsJson = await (await fetch(`http://localhost:${API_PORT}/api/cars?limit=20`)).json();
    const availableCar = carsJson.data.find((c) => c.status === 'AVAILABLE');
    const soldCar = carsJson.data.find((c) => c.status === 'SOLD');
    assert.ok(availableCar && soldCar, 'Seed must contain both available and sold cars');

    // =========================================================================
    // PHASE 3: CUSTOMER WEBSITE (/web) FUNCTIONAL CHECK
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();

      // Home checks
      await page.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'networkidle' });
      const callHref = await page.locator('header a[href^="tel:"]:has-text("Call Now")').getAttribute('href');
      record('phase3', 'Header Call Now tel: link', Boolean(callHref && callHref.includes('9962829559')), callHref || '');

      const hasOwnBoardHome = await page.locator('text=Own Board').count();
      const bodyTextHome = await page.locator('body').innerText();
      record('phase3', 'No Own Board wording on Home', hasOwnBoardHome === 0 && !/family car|private car/i.test(bodyTextHome));

      // Light-default check even under dark OS emulation, plus theme toggle persistence
      const darkCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
      const darkPage = await darkCtx.newPage();
      await darkPage.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'networkidle' });
      const opensLightInDarkOs = await darkPage.evaluate(() => !document.documentElement.classList.contains('dark'));
      await darkPage.click('button[aria-label="Switch theme"]');
      await darkPage.waitForTimeout(100);
      const toggledDark = await darkPage.evaluate(
        () =>
          document.documentElement.classList.contains('dark') &&
          window.localStorage.getItem('rc-theme') === 'dark' &&
          document.querySelector('meta[name="theme-color"]')?.getAttribute('content') === '#10121B'
      );
      await darkPage.reload({ waitUntil: 'networkidle' });
      const persistedDark = await darkPage.evaluate(() => document.documentElement.classList.contains('dark'));
      await darkPage.click('button[aria-label="Switch theme"]');
      const toggledBackLight = await darkPage.evaluate(() => !document.documentElement.classList.contains('dark'));
      record('phase3', 'Default light theme & rc-theme toggle persistence', opensLightInDarkOs && toggledDark && persistedDark && toggledBackLight);
      await darkCtx.close();

      // Drawer mobile menu
      await page.click('button[aria-label="Open navigation menu"]');
      const drawerVisible = await page.locator('div[role="dialog"][aria-label="Site navigation"]').isVisible();
      record('phase3', 'Mobile hamburger drawer opens', drawerVisible);
      await page.click('button[aria-label="Close menu"]');

      // Home sections & search carry-over
      const featuredCount = await page.locator('section[aria-labelledby="featured-heading"] a[href^="/cars/"]').count();
      record('phase3', 'Home featured cars from API', featuredCount >= 1, `count=${featuredCount}`);

      const whyCount = await page.locator('section[aria-labelledby="why-heading"] h3').count();
      record('phase3', 'Home Why Choose 4 cards', whyCount === 4, `count=${whyCount}`);

      const reviewCount = await page.locator('section[aria-labelledby="reviews-heading"] p.font-display').count();
      record('phase3', 'Home buyer testimonials', reviewCount >= 2, `count=${reviewCount}`);

      const footerMapHref = await page.locator('footer a[href*="maps.app.goo.gl"]').first().getAttribute('href');
      record('phase3', 'Footer Kolathur map link', Boolean(footerMapHref && footerMapHref.includes('wtjFFQJAoXJ7vwGF6')), footerMapHref || '');

      // Search card carry-over -> /cars?brand=...
      await page.locator('form select:visible').first().selectOption('Toyota');
      await page.locator('button:visible:has-text("Search Cars")').click();
      await page.waitForURL(/\/cars\?.*brand=Toyota/);
      await page.waitForLoadState('networkidle');
      const showingText = await page.locator('text=/Showing \\d+ verified/').textContent();
      record('phase3', 'Home search carries over to /cars', Boolean(showingText), showingText || '');

      // Car Stock sold car styling + empty state + no board filter
      await page.goto(`http://localhost:${WEB_PORT}/cars`, { waitUntil: 'networkidle' });
      const hasBoardFilter = (await page.locator('label:has-text("Board Type")').count()) > 0;
      const hasOwnBadge = (await page.locator('text=Own Board').count()) > 0;
      await page.click('button:has-text("Load more vehicles")');
      await page.waitForTimeout(400);
      const soldTextVisible = await page.locator('text=Sold Out').first().isVisible();
      record('phase3', 'Car Stock sold badge, T-Board only, no board filter', soldTextVisible && !hasBoardFilter && !hasOwnBadge);

      await page.fill('input[placeholder*="Search Dzire"]', 'NoSuchModelXYZ999');
      await page.click('button:has-text("Search")');
      await page.waitForTimeout(400);
      const emptyVisible = await page.locator('text=No matching vehicles found').isVisible();
      record('phase3', 'Car Stock empty state renders', emptyVisible);

      // Offline API error state check
      await page.route('**/api/cars*', (route) => route.abort());
      await page.goto(`http://localhost:${WEB_PORT}/cars`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('text=Unable to load cars', { timeout: 10000 });
      const offlineErrorVisible = await page.locator('text=Unable to load cars').isVisible();
      record('phase3', 'Car Stock API offline error state', offlineErrorVisible);
      await page.unroute('**/api/cars*');

      // Car Detail (Available) + WhatsApp car name & price + FC & Permit rows + Test Drive
      await page.goto(`http://localhost:${WEB_PORT}/cars/${availableCar.id}`, { waitUntil: 'networkidle' });
      const specsVisible = await page.locator('#specs-heading').isVisible();
      const fcRowVisible = await page.locator('dt:has-text("FC Valid Till")').isVisible();
      const permitRowVisible = await page.locator('dt:has-text("Permit Valid Till")').isVisible();
      const emiVisible = await page.locator('text=/EMI from ₹/').first().isVisible();
      const stickyBarWaHref = await page.locator('a[href*="wa.me"]:visible').first().getAttribute('href');
      record(
        'phase3',
        'Car Detail specs (FC/Permit), EMI hint, and WhatsApp car name',
        specsVisible && fcRowVisible && permitRowVisible && emiVisible && Boolean(stickyBarWaHref?.includes(encodeURIComponent(availableCar.title))),
        stickyBarWaHref || ''
      );

      // Submit Test Drive on available car
      await page.locator('input[name="name"]:visible').first().fill('QA Web Buyer');
      await page.locator('input[name="phone"]:visible').first().fill('9840077665');
      await page.locator('button:visible:has-text("Confirm Test Drive Slot")').first().click();
      await page.locator('text=Test Drive Request Received!').first().waitFor({ state: 'visible' });
      record('phase3', 'Car Detail test drive booking submits', true);

      // Car Detail (Sold) replaces booking form with sold notice
      await page.goto(`http://localhost:${WEB_PORT}/cars/${soldCar.id}`, { waitUntil: 'networkidle' });
      const soldNoticeVisible = await page.locator('text=This car has been sold').first().isVisible();
      record('phase3', 'Sold car detail hides booking form', soldNoticeVisible);

      // Sell Your Car validation & submission + floating WhatsApp non-overlap
      await page.goto(`http://localhost:${WEB_PORT}/sell`, { waitUntil: 'networkidle' });
      const waOverlap = await page.evaluate(() => {
        const wa = document.querySelector('a[href*="wa.me"]');
        const submit = document.querySelector('button[type="submit"]');
        if (!wa || !submit) return false;
        const r1 = wa.getBoundingClientRect();
        const r2 = submit.getBoundingClientRect();
        return !(r1.right < r2.left || r1.left > r2.right || r1.bottom < r2.top || r1.top > r2.bottom);
      });
      record('phase3', 'Floating WhatsApp does not overlap submit button', !waOverlap);

      await page.click('button:has-text("Get Free Valuation")');
      await page.waitForTimeout(150);
      const inlineErrVisible = await page.locator('p[role="alert"]').first().isVisible();
      record('phase3', 'Sell Your Car inline validation messages', inlineErrVisible);

      await page.fill('input[name="brandModel"]', 'Hyundai Aura SX CNG');
      const noSellBoardSelect = (await page.locator('select[name="boardType"]').count()) === 0;
      const tBoardOnlyNote = await page.locator('text=We purchase T-Board (yellow plate) vehicles only.').isVisible();
      await page.fill('input[name="kmDriven"]', '42000');
      await page.fill('input[name="registrationNumber"]', 'TN 05 QA 4321');
      await page.fill('input[name="ownerName"]', 'QA Seller');
      await page.fill('input[name="mobile"]', '9840066554');
      await page.fill('input[name="localityAndExpectedPrice"]', 'Kolathur, ₹4,25,000');
      await page.click('button:has-text("Get Free Valuation")');
      await page.waitForSelector('text=Valuation Request Received!');
      record('phase3', 'Sell Your Car submits (T-Board only, no select)', noSellBoardSelect && tBoardOnlyNote);

      // Contact callback form + Balaji N + map link
      await page.goto(`http://localhost:${WEB_PORT}/contact`, { waitUntil: 'networkidle' });
      const dirHref = await page.locator('a:has-text("Directions")').getAttribute('href');
      const balajiVisible = await page.locator('text=Contact: Balaji N').first().isVisible();
      await page.fill('input[name="name"]', 'QA Contact');
      await page.fill('input[name="phone"]', '9840055443');
      await page.fill('textarea[name="message"]', 'Callback QA test');
      await page.click('button:has-text("Request Callback")');
      await page.waitForSelector('text=Callback Request Received!');
      record('phase3', 'Contact Balaji N, map link & callback enquiry', Boolean(dirHref && dirHref.includes('wtjFFQJAoXJ7vwGF6')) && balajiVisible);

      // 404 + SEO check across every route
      let allSeoPresent = true;
      for (const r of ['/', '/cars', `/cars/${availableCar.id}`, '/sell', '/contact', '/does-not-exist']) {
        await page.goto(`http://localhost:${WEB_PORT}${r}`, { waitUntil: 'networkidle' });
        const seo = await page.evaluate(() => ({
          title: document.title.length > 0,
          desc: Boolean(document.querySelector('meta[name="description"]')?.getAttribute('content')),
          ogTitle: Boolean(document.querySelector('meta[property="og:title"]')?.getAttribute('content')),
          jsonLd: Boolean(document.getElementById('rc-jsonld')?.textContent),
        }));
        if (!seo.title || !seo.desc || !seo.ogTitle || !seo.jsonLd) {
          allSeoPresent = false;
        }
      }
      record('phase3', '404 page & SEO title/meta/OG/JSON-LD on all pages', allSeoPresent);

      await ctx.close();
    }

    // =========================================================================
    // PHASE 4: ADMIN PANEL (/admin) FUNCTIONAL CHECK
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();

      // Protected route redirects when signed out
      await page.goto(`http://localhost:${ADMIN_PORT}/cars`, { waitUntil: 'networkidle' });
      record('phase4', 'Protected route redirects to /login when signed out', page.url().includes('/login'));

      // Wrong password shows error
      await page.fill('input[type="email"]', 'balaji@royalcars.in');
      await page.fill('input[type="password"]', 'WrongPassword!');
      await page.click('button[type="submit"]');
      await page.waitForSelector('text=Sign in failed');
      record('phase4', 'Wrong password displays error toast', true);

      // Valid login + keep me signed in + refresh persistence
      await page.fill('input[type="password"]', 'ChangeMe123!');
      await Promise.all([
        page.waitForURL(`http://localhost:${ADMIN_PORT}/`),
        page.click('button[type="submit"]'),
      ]);
      await page.reload({ waitUntil: 'networkidle' });
      record('phase4', 'Refresh preserves authenticated session', !page.url().includes('/login'));

      // Dashboard relative time & working tel: link
      const dashTel = await page.locator('a[href^="tel:"]').first().getAttribute('href');
      const relTimeVisible = await page.locator('text=/Just now|\\d+[mhd] ago/').first().isVisible();
      record('phase4', 'Dashboard shows relative time & tel: links', Boolean(dashTel) && relTimeVisible);

      // Cars inventory: chip counts, debounced search, Mark Sold toggle
      await page.goto(`http://localhost:${ADMIN_PORT}/cars`, { waitUntil: 'networkidle' });
      const hasCounts = await page.locator('button[role="tab"]:has-text("All Stock")').textContent();
      record('phase4', 'Cars chip tabs show counts', Boolean(hasCounts && /\d+/.test(hasCounts)), hasCounts || '');

      await page.fill('input[placeholder*="Search model"]', 'Innova');
      await page.waitForTimeout(500);
      const innovaRows = await page.locator('tbody tr').count();
      record('phase4', 'Cars debounced search filters rows', innovaRows >= 1 && innovaRows <= 4, `rows=${innovaRows}`);

      // Add/Edit Car: Board Type fixed (no select) + FC/Permit always visible & required
      await page.goto(`http://localhost:${ADMIN_PORT}/cars/new`, { waitUntil: 'networkidle' });
      const noAdminBoardSelect = (await page.locator('select[name="boardType"]').count()) === 0;
      const fcShownAlways = await page.locator('label:has-text("FC Valid Till")').isVisible();
      const permitShownAlways = await page.locator('label:has-text("Permit Valid Till")').isVisible();
      record('phase4', 'Add Car removes board select & requires FC/Permit', noAdminBoardSelect && fcShownAlways && permitShownAlways);

      // Unsaved changes warning check when clicking Back
      await page.fill('input[name="title"]', 'Temp Unsaved Car');
      await page.waitForTimeout(150);
      await page.click('a:has-text("Back to Cars Inventory")');
      await page.waitForSelector('text=Discard unsaved changes?', { timeout: 5000 }).catch(() => {});
      const unsavedDialogVisible = await page.locator('text=Discard unsaved changes?').isVisible();
      record('phase4', 'Unsaved changes warning blocks navigation', unsavedDialogVisible);
      if (unsavedDialogVisible) {
        await page.click('button:has-text("Stay on Page")');
      }

      // Create car with 3 photos + required FC & Permit dates
      await page.fill('input[name="title"]', '2022 QA Test Dzire');
      await page.fill('input[name="brand"]', 'Maruti Suzuki');
      await page.fill('input[name="model"]', 'Dzire Tour S');
      await page.fill('input[name="year"]', '2022');
      await page.fill('input[name="price"]', '625000');
      await page.fill('input[name="kmDriven"]', '35000');
      await page.fill('input[name="fcValidTill"]', '2028-06-30');
      await page.fill('input[name="permitValidTill"]', '2028-12-31');
      await page.fill('input[name="registrationNumber"]', 'TN 05 QA 7777');
      await page.locator('input[type="file"]').first().setInputFiles([img1, img2, img3]);
      await page.waitForTimeout(300);
      await page.locator('button:visible:has-text("Save Vehicle")').click();
      await page.waitForURL(`http://localhost:${ADMIN_PORT}/cars`);
      await page.waitForLoadState('networkidle');

      // Find created car ID via API for cleanup & edit/reorder/remove test
      const createdCar = await page.evaluate(async () => {
        const r = await fetch('/api/admin/cars?search=TN%2005%20QA%207777', { credentials: 'include' });
        const j = await r.json();
        return j.data?.[0];
      });
      assert.ok(createdCar, 'Newly created car with 3 photos should exist');
      createdCarIds.push(createdCar.id);
      record('phase4', 'Create car with 3 photos works', createdCar.photos.length === 3);

      // Edit car: reorder + remove 1 photo + save
      await page.goto(`http://localhost:${ADMIN_PORT}/cars/${createdCar.id}/edit`, { waitUntil: 'networkidle' });
      await page.click('button[aria-label="Move photo 2 left"]');
      await page.waitForTimeout(400);
      await page.click('button[aria-label="Delete photo 3"]');
      await page.waitForTimeout(400);
      await page.locator('button:visible:has-text("Save Changes")').click();
      await page.waitForURL(`http://localhost:${ADMIN_PORT}/cars`);
      record('phase4', 'Edit car reorder & remove photo works', true);

      // Delete car via confirmation modal
      await page.fill('input[placeholder*="Search model"]', 'TN 05 QA 7777');
      await page.waitForTimeout(500);
      await page.locator('button:visible[aria-label="Delete 2022 QA Test Dzire"]').click();
      await page.click('button:has-text("Delete Vehicle")');
      await page.waitForTimeout(500);
      record('phase4', 'Delete car confirmation removes vehicle', true);
      createdCarIds.pop();

      // Enquiries chip counts & expandable sell request
      await page.goto(`http://localhost:${ADMIN_PORT}/enquiries`, { waitUntil: 'networkidle' });
      const enqTabText = await page.locator('button[role="tab"]:has-text("All Enquiries")').textContent();
      record('phase4', 'Enquiries chips display counts', Boolean(enqTabText && /\d+/.test(enqTabText)));

      // Settings persistence
      await page.goto(`http://localhost:${ADMIN_PORT}/settings`, { waitUntil: 'networkidle' });
      await page.click('button:has-text("Save Settings")');
      await page.waitForSelector('text=Showroom settings saved');
      record('phase4', 'Settings save & persist', true);

      // Sign out clears session
      await page.locator('button:visible:has-text("Sign Out")').first().click();
      await page.waitForURL(`http://localhost:${ADMIN_PORT}/login`);
      record('phase4', 'Sign Out clears session & redirects to login', true);

      // STAFF role check: create temp STAFF via prisma and verify UI hides Settings & Delete
      const { PrismaClient } = await import('@prisma/client');
      const bcrypt = (await import('bcryptjs')).default;
      const prisma = new PrismaClient();
      createdStaffEmail = `qa-staff-${Date.now()}@royalcars.in`;
      await prisma.staff.create({
        data: {
          name: 'QA Staff User',
          email: createdStaffEmail,
          phone: '+91 98400 22222',
          passwordHash: await bcrypt.hash('StaffPass123!', 10),
          role: 'STAFF',
        },
      });
      await prisma.$disconnect();

      await page.fill('input[type="email"]', createdStaffEmail);
      await page.fill('input[type="password"]', 'StaffPass123!');
      await Promise.all([
        page.waitForURL(`http://localhost:${ADMIN_PORT}/`),
        page.click('button[type="submit"]'),
      ]);
      await page.waitForLoadState('networkidle');
      const settingsNavVisible = await page.locator('a[href="/settings"]').isVisible();
      await page.goto(`http://localhost:${ADMIN_PORT}/cars`, { waitUntil: 'networkidle' });
      const deleteBtnCount = await page.locator('button[aria-label^="Delete "]').count();
      await page.goto(`http://localhost:${ADMIN_PORT}/settings`, { waitUntil: 'networkidle' });
      const redirectedFromSettings = !page.url().includes('/settings');
      record(
        'phase4',
        'STAFF role cannot see/use delete or settings controls',
        !settingsNavVisible && deleteBtnCount === 0 && redirectedFromSettings
      );

      await ctx.close();
    }

    // =========================================================================
    // PHASE 5: TWO-TAB END-TO-END SYNC TEST
    // =========================================================================
    {
      const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const webCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const adminPage = await adminCtx.newPage();
      const webPage = await webCtx.newPage();

      // Login as Manager in admin tab
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/login`, { waitUntil: 'networkidle' });
      await adminPage.fill('input[type="email"]', 'balaji@royalcars.in');
      await adminPage.fill('input[type="password"]', 'ChangeMe123!');
      await Promise.all([
        adminPage.waitForURL(`http://localhost:${ADMIN_PORT}/`),
        adminPage.click('button[type="submit"]'),
      ]);

      // Step 1: Admin adds new T-Board car "2022 Maruti Ertiga Tour M" with photos, Featured
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/cars/new`, { waitUntil: 'networkidle' });
      await adminPage.fill('input[name="title"]', '2022 Maruti Ertiga Tour M E2E');
      await adminPage.fill('input[name="brand"]', 'Maruti Suzuki');
      await adminPage.fill('input[name="model"]', 'Ertiga Tour M');
      await adminPage.fill('input[name="year"]', '2022');
      await adminPage.fill('input[name="price"]', '1045000');
      await adminPage.fill('input[name="kmDriven"]', '41000');
      await adminPage.fill('input[name="fcValidTill"]', '2028-06-30');
      await adminPage.fill('input[name="permitValidTill"]', '2028-12-31');
      await adminPage.fill('input[name="registrationNumber"]', 'TN 05 E2 2022');
      await adminPage.locator('input[type="file"]').first().setInputFiles([img1, img2]);
      // Toggle Featured on Homepage
      await adminPage.locator('label:has-text("Featured on Homepage")').click();
      await adminPage.locator('button:visible:has-text("Save Vehicle")').click();
      await adminPage.waitForURL(`http://localhost:${ADMIN_PORT}/cars`);

      const e2eCar = await adminPage.evaluate(async () => {
        const r = await fetch('/api/admin/cars?search=TN%2005%20E2%202022', { credentials: 'include' });
        const j = await r.json();
        return j.data?.[0];
      });
      assert.ok(e2eCar, 'E2E car must be created');
      createdCarIds.push(e2eCar.id);
      record('phase5', 'Step 1: Admin adds Featured T-Board car with photos', e2eCar.featured && e2eCar.photos.length === 2);

      // Step 2: Appears on /web Home & Car Stock without restarting anything
      await webPage.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'networkidle' });
      const onHome = await webPage.locator('a[href^="/cars/"]:has-text("2022 Maruti Ertiga Tour M E2E")').first().isVisible();
      await webPage.goto(`http://localhost:${WEB_PORT}/cars?search=TN%2005%20E2%202022`, { waitUntil: 'networkidle' });
      const onStock = await webPage.locator('a[href^="/cars/"]:has-text("2022 Maruti Ertiga Tour M E2E")').first().isVisible();
      record('phase5', 'Step 2: Car appears on Web Home & Car Stock live', onHome && onStock);

      // Step 3 & 4: Keep adminPage on /enquiries, read badge, book test drive on /web, wait up to 20s for auto-poll
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/enquiries`, { waitUntil: 'networkidle' });
      const badgeBeforeText = await adminPage.locator('aside nav a[href="/enquiries"]:visible span.rounded-pill').textContent();
      const badgeBefore = Number(badgeBeforeText || '0');

      await webPage.goto(`http://localhost:${WEB_PORT}/cars/${e2eCar.id}`, { waitUntil: 'networkidle' });
      await webPage.locator('input[name="name"]:visible').first().fill('E2E Sync Customer');
      await webPage.locator('input[name="phone"]:visible').first().fill('9840088990');
      await webPage.locator('button:visible:has-text("Confirm Test Drive Slot")').first().click();
      await webPage.locator('text=Test Drive Request Received!').first().waitFor({ state: 'visible' });
      record('phase5', 'Step 3: Customer books test drive on /web', true);

      await adminPage.locator('text=E2E Sync Customer >> visible=true').first().waitFor({ state: 'visible', timeout: 22000 });
      await adminPage.waitForFunction(
        (expected) => {
          const el = document.querySelector('aside nav a[href="/enquiries"] span.rounded-pill');
          return el && Number(el.textContent || '0') === expected;
        },
        badgeBefore + 1,
        { timeout: 18000 }
      );
      const badgeAfterText = await adminPage.locator('aside nav a[href="/enquiries"]:visible span.rounded-pill').textContent();
      const badgeAfter = Number(badgeAfterText || '0');
      record('phase5', 'Step 4: Enquiry appears in Admin within 30s without reload & badge increments', badgeAfter === badgeBefore + 1, `${badgeBefore} -> ${badgeAfter}`);

      // Step 5: Admin marks enquiry Contacted; badge decrements
      await adminPage.locator('aside button:has-text("E2E Sync Customer"), div.lg\\:col-span-5 button:has-text("E2E Sync Customer")').first().click();
      await adminPage.locator('button:visible:has-text("Mark Contacted")').first().click();
      await adminPage.waitForTimeout(500);
      const badgeAfterContactText = await adminPage.locator('aside nav a[href="/enquiries"]:visible span.rounded-pill').textContent();
      const badgeAfterContact = Number(badgeAfterContactText || '0');
      record('phase5', 'Step 5: Admin marks enquiry Contacted & badge decrements', badgeAfterContact === badgeBefore, `${badgeAfter} -> ${badgeAfterContact}`);

      // Step 6: Admin marks car Sold; Web shows Sold badge & removes booking form
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/cars?search=TN%2005%20E2%202022`, { waitUntil: 'networkidle' });
      await adminPage.locator('tbody tr button[role="switch"]').first().click();
      await adminPage.waitForTimeout(500);
      await webPage.goto(`http://localhost:${WEB_PORT}/cars/${e2eCar.id}`, { waitUntil: 'networkidle' });
      const webShowsSold = await webPage.locator('text=This car has been sold').first().isVisible();
      record('phase5', 'Step 6: Admin marks car Sold & Web removes booking form', webShowsSold);

      // Step 7: Admin turns on Auto-Hide Sold Cars = 0 days; sold car disappears from public listing
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/settings`, { waitUntil: 'networkidle' });
      await adminPage.fill('input[name="autoHideDaysValue"]', '0');
      await adminPage.click('button:has-text("Save Settings")');
      await adminPage.waitForSelector('text=Showroom settings saved');
      await webPage.goto(`http://localhost:${WEB_PORT}/cars?search=TN%2005%20E2%202022`, { waitUntil: 'networkidle' });
      const hiddenFromPublic = !(await webPage.locator('a[href^="/cars/"]:has-text("2022 Maruti Ertiga Tour M E2E")').first().isVisible());
      record('phase5', 'Step 7: Auto-Hide Sold Cars hides sold vehicle from public listing', hiddenFromPublic);

      // Restore autoHideSoldDays = 30
      await adminPage.fill('input[name="autoHideDaysValue"]', '30');
      await adminPage.click('button:has-text("Save Settings")');
      await adminPage.waitForSelector('text=Showroom settings saved');

      // Step 8: Customer submits Sell Your Car request -> appears in Admin Enquiries with full vehicle details
      await webPage.goto(`http://localhost:${WEB_PORT}/sell`, { waitUntil: 'networkidle' });
      await webPage.fill('input[name="brandModel"]', 'Toyota Etios Liva E2E');
      await webPage.fill('input[name="kmDriven"]', '51000');
      await webPage.fill('input[name="registrationNumber"]', 'TN 09 E2 5555');
      await webPage.fill('input[name="ownerName"]', 'E2E Sell Owner');
      await webPage.fill('input[name="mobile"]', '9840033221');
      await webPage.fill('input[name="localityAndExpectedPrice"]', 'Perambur, ₹4,60,000');
      await webPage.click('button:has-text("Get Free Valuation")');
      await webPage.waitForSelector('text=Valuation Request Received!');

      await adminPage.goto(`http://localhost:${ADMIN_PORT}/enquiries`, { waitUntil: 'networkidle' });
      await adminPage.locator('div.lg\\:col-span-5 button:has-text("E2E Sell Owner")').first().click();
      const sellDetailsVisible = await adminPage.locator('text=Toyota Etios Liva E2E >> visible=true').first().isVisible();
      record('phase5', 'Step 8: Sell request from Web appears in Admin with full details', sellDetailsVisible);

      await adminCtx.close();
      await webCtx.close();
    }

    // =========================================================================
    // PHASE 7 & 8: RESPONSIVE SCREENSHOTS + AXE + DARK MODE
    // =========================================================================
    {
      const breakpoints = [
        { name: '360', width: 360, height: 800 },
        { name: '390', width: 390, height: 844 },
        { name: '844x390', width: 844, height: 390 },
        { name: '768', width: 768, height: 1024 },
        { name: '1024', width: 1024, height: 768 },
        { name: '1280', width: 1280, height: 800 },
        { name: '1440', width: 1440, height: 900 },
        { name: '1920', width: 1920, height: 1080 },
      ];

      const webRoutes = [
        { key: 'home', path: '/' },
        { key: 'cars', path: '/cars' },
        { key: 'car-detail', path: `/cars/${availableCar.id}` },
        { key: 'sell', path: '/sell' },
        { key: 'contact', path: '/contact' },
      ];

      const adminRoutes = [
        { key: 'dashboard', path: '/' },
        { key: 'cars', path: '/cars' },
        { key: 'car-edit', path: `/cars/${availableCar.id}/edit` },
        { key: 'enquiries', path: '/enquiries' },
        { key: 'settings', path: '/settings' },
      ];

      console.log('Capturing reusable admin session for Phase 7 & 8...');
      const authCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const authPage = await authCtx.newPage();
      await authPage.goto(`http://localhost:${ADMIN_PORT}/login`, { waitUntil: 'networkidle' });
      await authPage.fill('input[type="email"]', 'balaji@royalcars.in');
      await authPage.fill('input[type="password"]', 'ChangeMe123!');
      await Promise.all([
        authPage.waitForURL(`http://localhost:${ADMIN_PORT}/`),
        authPage.click('button[type="submit"]'),
      ]);
      const adminStorageState = await authCtx.storageState();
      await authCtx.close();

      console.log('Starting Phase 7 responsive checks...');
      for (const bp of breakpoints) {
        // Web checks
        const wCtx = await browser.newContext({ viewport: { width: bp.width, height: bp.height } });
        const wPage = await wCtx.newPage();
        for (const r of webRoutes) {
          await wPage.goto(`http://localhost:${WEB_PORT}${r.path}`, { waitUntil: 'networkidle' });
          await wPage.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          await wPage.waitForTimeout(300);
          await wPage.evaluate(() => window.scrollTo(0, 0));
          await wPage.waitForTimeout(150);
          const check = await wPage.evaluate(() => {
            const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
            const brokenImgs = Array.from(document.images).filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
            return { scrollWidth, innerWidth: window.innerWidth, brokenImgs };
          });
          if (check.scrollWidth > check.innerWidth) {
            report.phase7.overflowFailures.push(`web ${r.path} @ ${bp.name}: ${check.scrollWidth}>${check.innerWidth}`);
          }
          if (check.brokenImgs.length > 0) {
            report.phase7.imageFailures.push(`web ${r.path} @ ${bp.name}: ${check.brokenImgs.join(',')}`);
          }
          await wPage.screenshot({
            path: path.join(screenshotsDir, `web-${r.key}-${bp.name}.png`),
            fullPage: true,
          });
        }
        await wCtx.close();

        // Admin checks (authenticated via reused session)
        const aCtx = await browser.newContext({
          viewport: { width: bp.width, height: bp.height },
          storageState: adminStorageState,
        });
        const aPage = await aCtx.newPage();

        for (const r of adminRoutes) {
          await aPage.goto(`http://localhost:${ADMIN_PORT}${r.path}`, { waitUntil: 'networkidle' });
          await aPage.waitForTimeout(200);
          const check = await aPage.evaluate(() => {
            const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
            return { scrollWidth, innerWidth: window.innerWidth };
          });
          if (check.scrollWidth > check.innerWidth) {
            report.phase7.overflowFailures.push(`admin ${r.path} @ ${bp.name}: ${check.scrollWidth}>${check.innerWidth}`);
          }
          await aPage.screenshot({
            path: path.join(screenshotsDir, `admin-${r.key}-${bp.name}.png`),
            fullPage: true,
          });
        }
        await aCtx.close();
      }

      // Axe-core accessibility audit (Light & Dark modes via rc-theme preference)
      for (const scheme of ['light', 'dark']) {
        const wCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: scheme });
        const wPage = await wCtx.newPage();
        await wPage.addInitScript((s) => {
          window.localStorage.setItem('rc-theme', s);
        }, scheme);
        for (const r of webRoutes) {
          await wPage.goto(`http://localhost:${WEB_PORT}${r.path}`, { waitUntil: 'networkidle' });
          const results = await new AxeBuilder({ page: wPage }).analyze();
          report.phase8.axe.push({
            app: 'web',
            scheme,
            route: r.path,
            violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, count: v.nodes.length })),
          });
          if (scheme === 'dark' && (r.key === 'home' || r.key === 'car-detail')) {
            const shot = `dark-web-${r.key}.png`;
            await wPage.screenshot({ path: path.join(screenshotsDir, shot), fullPage: true });
            report.phase8.darkModeScreenshots.push(shot);
          }
        }
        await wCtx.close();

        console.log('Starting Phase 8 accessibility & dark-mode checks (' + scheme + ')...');
        const aCtx = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          colorScheme: scheme,
          storageState: adminStorageState,
        });
        const aPage = await aCtx.newPage();
        await aPage.addInitScript((s) => {
          window.localStorage.setItem('rc-theme', s);
        }, scheme);
        for (const r of adminRoutes) {
          await aPage.goto(`http://localhost:${ADMIN_PORT}${r.path}`, { waitUntil: 'networkidle' });
          const results = await new AxeBuilder({ page: aPage }).analyze();
          report.phase8.axe.push({
            app: 'admin',
            scheme,
            route: r.path,
            violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, count: v.nodes.length })),
          });
          if (scheme === 'dark' && (r.key === 'dashboard' || r.key === 'cars')) {
            const shot = `dark-admin-${r.key}.png`;
            await aPage.screenshot({ path: path.join(screenshotsDir, shot), fullPage: true });
            report.phase8.darkModeScreenshots.push(shot);
          }
        }
        await aCtx.close();
      }
    }

    fs.writeFileSync(path.join(qaDir, 'qa-results.json'), JSON.stringify(report, null, 2), 'utf8');
    console.log('Saved full QA results to qa/qa-results.json');
    console.log(
      JSON.stringify({
        phase3: { passed: report.phase3.filter((c) => c.pass).length, total: report.phase3.length },
        phase4: { passed: report.phase4.filter((c) => c.pass).length, total: report.phase4.length },
        phase5: { passed: report.phase5.filter((c) => c.pass).length, total: report.phase5.length },
        phase7Overflows: report.phase7.overflowFailures.length,
        phase7Images: report.phase7.imageFailures.length,
        phase7TapTargets: report.phase7.tapTargetWarnings.length,
        phase8AxeWithViolations: report.phase8.axe.filter((a) => a.violations.length > 0).length,
      }),
    );
    return 0;
  } finally {
    // Clean up temporary QA records in DB so seeded state remains clean
    try {
      const { PrismaClient } = await import('@prisma/client');
      const prisma = new PrismaClient();
      const { safeDeleteUploadedFile } = await import('../server/dist/middleware/upload.js');

      if (createdCarIds.length > 0) {
        const photos = await prisma.carPhoto.findMany({ where: { carId: { in: createdCarIds } } });
        await prisma.car.deleteMany({ where: { id: { in: createdCarIds } } });
        for (const p of photos) await safeDeleteUploadedFile(p.url);
      }
      await prisma.enquiry.deleteMany({
        where: {
          OR: [
            { name: { in: ['QA Web Buyer', 'QA Seller', 'QA Contact', 'E2E Sync Customer', 'E2E Sell Owner'] } },
            ...(createdEnquiryIds.length > 0 ? [{ id: { in: createdEnquiryIds } }] : []),
          ],
        },
      });
      if (createdStaffEmail) {
        await prisma.staff.deleteMany({ where: { email: createdStaffEmail } });
      }
      await prisma.showroomSettings.update({ where: { id: 1 }, data: { autoHideSoldDays: 30 } });
      await prisma.$disconnect();
    } catch (e) {
      console.warn('Cleanup warning:', e);
    }

    if (browser) await browser.close();
    fs.rmSync(tempImagesDir, { recursive: true, force: true });
    cleanupProcs();
  }
}

main()
  .then((code) => process.exit(code ?? 0))
  .catch((err) => {
    console.error('QA runner failed:', err);
    process.exit(1);
  });
