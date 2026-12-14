import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import rawFfmpeg from 'ffmpeg-static';

const execFileAsync = promisify(execFile);
const ffmpegBin =
  typeof rawFfmpeg === 'string'
    ? rawFfmpeg
    : rawFfmpeg?.default ?? null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const serverRoot = path.join(repoRoot, 'server');
const webRoot = path.join(repoRoot, 'web');
const adminRoot = path.join(repoRoot, 'admin');
const popupScreenshotsDir = path.join(__dirname, 'popup-screenshots');

const API_PORT = 4097;
const WEB_PORT = 4197;
const ADMIN_PORT = 4198;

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

async function createSampleImage(color = { r: 0, g: 32, b: 70 }, textLabel = 'RC') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
    <rect width="400" height="300" fill="rgb(${color.r},${color.g},${color.b})" />
    <text x="50%" y="52%" text-anchor="middle" fill="#FFC83F" font-size="48" font-family="sans-serif" font-weight="bold">${textLabel}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * Generates a minimal, spec-compliant binary glTF 2.0 (.glb) buffer containing
 * a simple single-triangle 3D mesh so Three.js GLTFLoader parses and renders it cleanly.
 */
function createMinimalValidGlb() {
  const positions = new Float32Array([
    -0.8, 0.2, 0.0,
     0.8, 0.2, 0.0,
     0.0, 1.1, 0.0,
  ]);
  const binBuf = Buffer.from(positions.buffer);
  const binPad = (4 - (binBuf.length % 4)) % 4;
  const binChunkData = Buffer.concat([binBuf, Buffer.alloc(binPad)]);

  const gltfJson = JSON.stringify({
    asset: { version: '2.0', generator: 'RoyalCarsQA' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0 },
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        pbrMetallicRoughness: {
          baseColorFactor: [1.0, 0.78, 0.25, 1.0],
          metallicFactor: 0.4,
          roughnessFactor: 0.35,
        },
        doubleSided: true,
      },
    ],
    buffers: [{ byteLength: binBuf.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: binBuf.length }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [-0.8, 0.2, 0],
        max: [0.8, 1.1, 0],
      },
    ],
  });
  const jsonRaw = Buffer.from(gltfJson, 'utf8');
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunkData = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);

  const totalLength = 12 + 8 + jsonChunkData.length + 8 + binChunkData.length;
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunkData.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunkData.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // BIN

  return Buffer.concat([header, jsonHeader, jsonChunkData, binHeader, binChunkData]);
}

async function main() {
  fs.mkdirSync(popupScreenshotsDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-3d-qa-'));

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

  const results = [];
  const record = (name, pass, details = '') => {
    results.push({ name, pass, details });
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${details ? ` (${details})` : ''}`);
  };

  let browser;
  const createdTempCarIds = [];

  try {
    await waitForHttp(`http://localhost:${API_PORT}/api/health`);
    await waitForHttp(`http://localhost:${WEB_PORT}/`);
    await waitForHttp(`http://localhost:${ADMIN_PORT}/`);

    const carsRes = await fetch(`http://localhost:${API_PORT}/api/cars?limit=20`);
    const carsJson = await carsRes.json();
    const spinCar = carsJson.data.find((c) => c.spinFrameCount >= 36 && c.status === 'AVAILABLE');
    const photoOnlyCar = carsJson.data.find((c) => c.spinFrameCount === 0 && !c.modelGlbUrl && c.status === 'AVAILABLE');
    const soldCar = carsJson.data.find((c) => c.status === 'SOLD');
    assert.ok(spinCar && photoOnlyCar && soldCar, 'Seed must have 360-spin car, photo-only car, and sold car');

    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    });

    // =========================================================================
    // 1. POP-UP BEHAVIOR & ACCESSIBILITY + SCREENSHOTS AT PHONE / TABLET / DESKTOP
    // =========================================================================
    for (const vp of [
      { key: 'desktop-1440', width: 1440, height: 900, mobile: false },
      { key: 'tablet-768', width: 768, height: 1024, mobile: false },
      { key: 'phone-390', width: 390, height: 844, mobile: true },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: vp.mobile,
      });
      const page = await ctx.newPage();

      await page.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'networkidle' });
      const firstFeaturedCard = page
        .locator('section[aria-labelledby="featured-heading"] a[href^="/cars/"]')
        .first();
      await firstFeaturedCard.focus();
      await firstFeaturedCard.click();

      const dialog = page.locator('[role="dialog"][aria-modal="true"]');
      await dialog.waitFor({ state: 'visible', timeout: 8000 });
      await page.waitForTimeout(450);

      const box = await dialog.boundingBox();
      const layoutStats = await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const vw = window.innerWidth;
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
        return {
          width: dlg?.getBoundingClientRect().width ?? 0,
          height: dlg?.getBoundingClientRect().height ?? 0,
          vw,
          overflow,
          urlPath: window.location.pathname,
          scrollLocked: document.body.style.overflow === 'hidden',
        };
      });

      const layoutValid =
        !layoutStats.overflow &&
        layoutStats.scrollLocked &&
        /^\/cars\/.+/.test(layoutStats.urlPath) &&
        (vp.width >= 1024 ? layoutStats.width >= 980 && layoutStats.width <= 1140 : layoutStats.width >= vp.width - 4);
      record(
        `Popup opens cleanly on ${vp.key} (${vp.width}px)`,
        Boolean(box && layoutValid),
        `w=${Math.round(layoutStats.width)}, url=${layoutStats.urlPath}, overflow=${layoutStats.overflow}`
      );

      // Capture LIGHT screenshot
      await page.screenshot({
        path: path.join(popupScreenshotsDir, `popup-${vp.key}-light.png`),
      });

      if (vp.key === 'desktop-1440') {
        const axeLight = await new AxeBuilder({ page }).analyze();
        if (axeLight.violations.length > 0) {
          console.log('AXE LIGHT VIOLATIONS:', JSON.stringify(axeLight.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ html: n.html, summary: n.failureSummary })) })), null, 2));
        }
      }

      // Switch to DARK theme & capture DARK screenshot
      await page.evaluate(() => {
        document.documentElement.classList.add('dark');
        window.localStorage.setItem('rc-theme', 'dark');
      });
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(popupScreenshotsDir, `popup-${vp.key}-dark.png`),
      });

      if (vp.key === 'desktop-1440') {
        const axeDark = await new AxeBuilder({ page }).analyze();
        if (axeDark.violations.length > 0) {
          console.log('AXE DARK VIOLATIONS:', JSON.stringify(axeDark.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ html: n.html, summary: n.failureSummary })) })), null, 2));
        }
      }

      if (vp.key === 'desktop-1440') {
        // Test Prev/Next arrows
        const initialUrl = page.url();
        await dialog.locator('button[aria-label="Next vehicle"]').click();
        await page.waitForTimeout(300);
        const afterNextUrl = page.url();
        record('Popup Next car arrow switches vehicle', afterNextUrl !== initialUrl, `${initialUrl} -> ${afterNextUrl}`);

        await dialog.locator('button[aria-label="Previous vehicle"]').click();
        await page.waitForTimeout(300);
        record('Popup Previous car arrow restores vehicle', page.url() === initialUrl);

        // Test Tab focus trap stays inside dialog
        for (let t = 0; t < 8; t++) {
          await page.keyboard.press('Tab');
        }
        const focusInsideDialog = await page.evaluate(() => {
          const dlg = document.querySelector('[role="dialog"]');
          return Boolean(dlg && dlg.contains(document.activeElement));
        });
        record('Popup Tab focus trap remains inside dialog', focusInsideDialog);

        // Escape closes & restores focus
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const closedEsc = (await dialog.count()) === 0;
        const focusRestored = await page.evaluate(() =>
          document.activeElement?.getAttribute('href')?.startsWith('/cars/') ?? false
        );
        record('Popup Escape closes and restores focus to card', closedEsc && focusRestored);

        // Re-open from Car Stock and test Back button + Backdrop click + X close
        await page.goto(`http://localhost:${WEB_PORT}/cars`, { waitUntil: 'networkidle' });
        await page.locator('a[href^="/cars/"]').first().click();
        await dialog.waitFor({ state: 'visible' });
        await page.goBack();
        await page.waitForTimeout(350);
        record('Popup closes on browser Back button', (await dialog.count()) === 0);

        // Open by clicking card, close via backdrop click
        await page.locator('a[href^="/cars/"]').first().click();
        await dialog.waitFor({ state: 'visible' });
        await page.mouse.click(12, 12);
        await page.waitForTimeout(350);
        record('Popup closes on backdrop click', (await dialog.count()) === 0);

        // Direct visit /cars/:id + reload preserves pop-up + SEO tags + Similar stock switch
        await page.goto(`http://localhost:${WEB_PORT}/cars/${spinCar.id}`, { waitUntil: 'networkidle' });
        await page.reload({ waitUntil: 'networkidle' });
        await dialog.waitFor({ state: 'visible' });
        const seoAndTitle = await page.evaluate((expectedModel) => ({
          titleOk: document.title.includes(expectedModel),
          jsonLd: document.getElementById('rc-jsonld')?.textContent || '',
        }), spinCar.model);
        record(
          'Direct /cars/:id reload opens popup with SEO Vehicle JSON-LD',
          seoAndTitle.titleOk && seoAndTitle.jsonLd.includes('"@type":"Vehicle"') && seoAndTitle.jsonLd.includes(spinCar.model),
          seoAndTitle.titleOk ? 'ok' : 'title_mismatch'
        );

        // Click a Similar Stock car inside modal
        const similarCardBtn = dialog.locator('section[aria-label="Similar available cars"] button').first();
        if ((await similarCardBtn.count()) > 0) {
          const beforeUrl = page.url();
          await similarCardBtn.click();
          await page.waitForTimeout(300);
          record('Clicking Similar Stock switches popup car', page.url() !== beforeUrl);
        }

        // Sold car modal hides booking form
        await page.goto(`http://localhost:${WEB_PORT}/cars/${soldCar.id}`, { waitUntil: 'networkidle' });
        await dialog.waitFor({ state: 'visible' });
        const soldStateOk =
          (await dialog.locator('text=This car has been sold').isVisible()) &&
          (await dialog.locator('button:has-text("Confirm Test Drive Slot")').count()) === 0;
        record('Sold car popup shows notice and removes booking form', soldStateOk);
      }

      await ctx.close();
    }

    // =========================================================================
    // 2. 360° VIEWER CONTROLS, TIER 3 FALLBACK & SLOW NETWORK PRELOAD
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 250,
        downloadThroughput: (450 * 1024) / 8,
        uploadThroughput: (250 * 1024) / 8,
      });

      await page.goto(`http://localhost:${WEB_PORT}/cars/${spinCar.id}`, { waitUntil: 'domcontentloaded' });
      const dialog = page.locator('[role="dialog"]');
      await dialog.waitFor({ state: 'visible', timeout: 10000 });
      await dialog.locator('input[aria-label="Rotate vehicle angle"]').waitFor({ state: 'visible', timeout: 10000 });
      await page.screenshot({
        path: path.join(popupScreenshotsDir, 'popup-spin-360-desktop.png'),
      });

      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
      await page.waitForTimeout(500);

      const hintBefore = await dialog.locator('text=Drag to rotate').isVisible();
      const rangeInput = dialog.locator('input[aria-label="Rotate vehicle angle"]');
      const angleBefore = await rangeInput.inputValue();

      // Drag across canvas + ArrowRight keyboard rotate + Zoom + Auto-rotate + Toggle Photos
      const spinArea = dialog.locator('img[alt*="360° angle"]').first();
      const sBox = await spinArea.boundingBox();
      assert.ok(sBox);
      await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + sBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(sBox.x + sBox.width / 2 + 120, sBox.y + sBox.height / 2, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(550);

      const hintAfter = await dialog.locator('text=Drag to rotate').count();
      const angleAfterDrag = await rangeInput.inputValue();

      // ArrowRight key rotate on viewer region
      const region = dialog.locator('div[role="region"][aria-label*="Interactive 360 degree"]');
      await region.focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(150);
      const angleAfterKey = await rangeInput.inputValue();

      // Zoom In & Zoom Out
      await dialog.locator('button[aria-label="Zoom in"]').click();
      const resetZoomVisible = await dialog.locator('button[aria-label="Reset zoom"]').isVisible();
      await dialog.locator('button[aria-label="Reset zoom"]').click();

      // Auto-rotate button toggle
      await dialog.locator('button[aria-label="Start auto-rotate"]').click();
      await page.waitForTimeout(250);
      const pauseVisible = await dialog.locator('button[aria-label="Pause auto-rotate"]').isVisible();
      await dialog.locator('button[aria-label="Pause auto-rotate"]').click();

      // Toggle Photos mode & back to 360° View
      await dialog.locator('div[aria-label="Viewer mode"] button:has-text("Photos")').click();
      const photosActive = await dialog.locator('button[aria-label="Previous photo"]').isVisible();
      await dialog.locator('div[aria-label="Viewer mode"] button:has-text("360° View")').click();

      record(
        'Tier 1 360 viewer drag, ArrowRight, Zoom, Auto-rotate, mode toggle & hint hide',
        hintBefore && hintAfter === 0 && angleAfterDrag !== angleBefore && angleAfterKey !== angleAfterDrag && resetZoomVisible && pauseVisible && photosActive,
        `frames: ${angleBefore} -> drag ${angleAfterDrag} -> key ${angleAfterKey}`
      );

      // Tier 3 Photo-only car check
      await page.goto(`http://localhost:${WEB_PORT}/cars/${photoOnlyCar.id}`, { waitUntil: 'networkidle' });
      await dialog.waitFor({ state: 'visible' });
      const has360Pill = await dialog.locator('div[aria-label="Viewer mode"] button:has-text("360° View")').count();
      const hasPhotosPill = await dialog.locator('div[aria-label="Viewer mode"] button:has-text("Photos")').isVisible();
      record('Tier 3 photo-only car labels Photos (never fakes 360°)', has360Pill === 0 && hasPhotosPill);

      await ctx.close();
    }

    // =========================================================================
    // 3. PETROL + CNG FILTERS & SELL FORM + ADMIN 30-PHOTO/VIDEO/GLB UPLOADS
    // =========================================================================
    {
      const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const adminPage = await adminCtx.newPage();

      // Sign in as Balaji N
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/login`, { waitUntil: 'networkidle' });
      await adminPage.fill('input[type="email"]', 'balaji@royalcars.in');
      await adminPage.fill('input[type="password"]', 'ChangeMe123!');
      await Promise.all([
        adminPage.waitForURL(`http://localhost:${ADMIN_PORT}/`),
        adminPage.click('button[type="submit"]'),
      ]);

      // Create temporary Petrol + CNG car
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/cars/new`, { waitUntil: 'networkidle' });
      await adminPage.fill('input[name="title"]', '2023 Maruti Dzire 3D QA');
      await adminPage.fill('input[name="brand"]', 'Maruti Suzuki');
      await adminPage.fill('input[name="model"]', 'Dzire Tour S');
      await adminPage.fill('input[name="year"]', '2023');
      await adminPage.fill('input[name="price"]', '695000');
      await adminPage.fill('input[name="kmDriven"]', '19500');
      await adminPage.selectOption('select[name="fuelType"]', 'Petrol+CNG');
      await adminPage.fill('input[name="fcValidTill"]', '2028-10-31');
      await adminPage.fill('input[name="permitValidTill"]', '2029-10-31');
      await adminPage.fill('input[name="registrationNumber"]', 'TN 05 3D 9999');

      // Generate cover photo + 30 walkaround frames + valid 1s MP4 + valid GLB
      const coverPath = path.join(tmpDir, 'cover.png');
      fs.writeFileSync(coverPath, await createSampleImage({ r: 0, g: 32, b: 70 }, 'COVER'));
      await adminPage.locator('input[type="file"]').nth(0).setInputFiles(coverPath);
      await adminPage.waitForTimeout(200);
      await adminPage.locator('button:visible:has-text("Save Vehicle")').click();
      await adminPage.waitForURL(`http://localhost:${ADMIN_PORT}/cars`);

      const qaCar = await adminPage.evaluate(async () => {
        const r = await fetch('/api/admin/cars?search=TN%2005%203D%209999', { credentials: 'include' });
        const j = await r.json();
        return j.data?.[0];
      });
      assert.ok(qaCar, 'QA car must be created');
      createdTempCarIds.push(qaCar.id);

      // Verify Admin Fuel Type filter shows Petrol + CNG
      await adminPage.selectOption('select[aria-label="Filter by fuel type"]', 'Petrol+CNG');
      await adminPage.waitForTimeout(450);
      const adminPetrolCngFound = await adminPage
        .locator('tbody tr:has-text("2023 Maruti Dzire 3D QA")')
        .first()
        .isVisible();
      record('Admin creates & filters Petrol + CNG vehicle', adminPetrolCngFound);

      // Go to Edit page to test 30-photo walkaround upload, reorder, video extraction, and GLB upload
      await adminPage.goto(`http://localhost:${ADMIN_PORT}/cars/${qaCar.id}/edit`, { waitUntil: 'networkidle' });

      const framePaths = [];
      for (let i = 1; i <= 30; i++) {
        const p = path.join(tmpDir, `walk-${String(i).padStart(2, '0')}.png`);
        const shade = Math.round((i / 30) * 180);
        fs.writeFileSync(p, await createSampleImage({ r: shade, g: 45, b: 95 }, `F${i}`));
        framePaths.push(p);
      }

      // 2nd input[type="file"] on Edit page is Spin360 walkaround multi-photo input
      await adminPage.locator('input[type="file"]').nth(1).setInputFiles(framePaths);
      await adminPage.waitForSelector('text=30 frames · 360° ready', { timeout: 45000 });
      await adminPage.locator('button[aria-label="Move spin frame 2 left"]').click();
      await adminPage.waitForTimeout(500);
      await adminPage.screenshot({
        path: path.join(popupScreenshotsDir, 'admin-spin-upload-1440.png'),
      });
      record('Admin uploads 30-photo walkaround set and reorders frames', true);

      // 3rd input[type="file"] is walkaround video upload -> extracts 36 frames
      if (ffmpegBin && fs.existsSync(ffmpegBin)) {
        const videoPath = path.join(tmpDir, 'walkaround.mp4');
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
          videoPath,
        ]);
        await adminPage.locator('input[type="file"]').nth(2).setInputFiles(videoPath);
        await adminPage.waitForSelector('text=36 frames · 360° ready', { timeout: 60000 });
        record('Admin uploads walkaround video -> server extracts 36 frames', true);
      }

      // 4th input[type="file"] is GLB 3D model upload
      const glbPath = path.join(tmpDir, 'qa-model.glb');
      fs.writeFileSync(glbPath, createMinimalValidGlb());
      await adminPage.locator('input[type="file"]').nth(3).setInputFiles(glbPath);
      await adminPage.waitForSelector('text=3D GLB ready', { timeout: 25000 });
      record('Admin uploads .glb 3D model cleanly', true);

      // Verify Tier 2 GLB viewer renders in customer pop-up right away!
      const webCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const webPage = await webCtx.newPage();
      await webPage.goto(`http://localhost:${WEB_PORT}/cars/${qaCar.id}`, { waitUntil: 'networkidle' });
      const dialog = webPage.locator('[role="dialog"]');
      await dialog.waitFor({ state: 'visible' });
      await dialog.locator('button[aria-label="Reset view"]').waitFor({ state: 'visible', timeout: 15000 });
      // Allow GLB loader to complete loading indicator dismissal if still loading
      await dialog.locator('text=Loading 3D Model').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
      const glbCanvasPresent = (await dialog.locator('canvas').count()) > 0;
      const modelTabActive = await dialog.locator('div[aria-label="Viewer mode"] button:has-text("3D Model")').isVisible();
      await webPage.waitForTimeout(400);
      await webPage.screenshot({
        path: path.join(popupScreenshotsDir, 'popup-glb-3d-desktop.png'),
      });
      record('Tier 2 Three.js GLB viewer renders with Reset view on customer popup', glbCanvasPresent && modelTabActive);

      // Customer Petrol + CNG filter & Petrol/CNG containment + Sell form check
      await webPage.goto(`http://localhost:${WEB_PORT}/cars`, { waitUntil: 'networkidle' });
      await webPage.locator('aside').getByLabel('Fuel Type').selectOption('Petrol+CNG');
      await webPage.waitForTimeout(450);
      const cngCarVisible = await webPage.locator('a[href^="/cars/"]:has-text("2023 Maruti Dzire 3D QA")').first().isVisible();

      await webPage.locator('aside').getByLabel('Fuel Type').selectOption('Petrol');
      await webPage.waitForTimeout(450);
      const petrolContainsCng = await webPage.locator('a[href^="/cars/"]:has-text("2023 Maruti Dzire 3D QA")').first().isVisible();

      await webPage.goto(`http://localhost:${WEB_PORT}/sell`, { waitUntil: 'networkidle' });
      const sellHasPetrolCng = (await webPage.locator('select[name="fuelType"] option[value="Petrol+CNG"]').count()) === 1;
      record(
        'Customer Car Stock & Sell form support Petrol + CNG filtering and selection',
        cngCarVisible && petrolContainsCng && sellHasPetrolCng
      );

      // Reduced motion + Scroll progress bar + Breakpoints (390/768/1024/1440) check
      await webPage.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'networkidle' });
      await webPage.evaluate(() => window.scrollTo(0, 600));
      await webPage.waitForTimeout(250);
      const scrollProgressScale = await webPage.evaluate(() => {
        const bar = document.querySelector('header div.origin-left');
        return bar ? getComputedStyle(bar).transform : 'none';
      });
      record('Sticky header gold scroll-progress bar animates on scroll', scrollProgressScale !== 'none');

      const reducedCtx = await browser.newContext({
        viewport: { width: 1024, height: 768 },
        reducedMotion: 'reduce',
      });
      const reducedPage = await reducedCtx.newPage();
      await reducedPage.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'networkidle' });
      const reducedNoOverflow = await reducedPage.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      );
      record('prefers-reduced-motion=reduce renders cleanly without overflow', reducedNoOverflow);
      await reducedCtx.close();

      await webCtx.close();

      // Clean up temporary QA car via Admin API so dev.db remains clean
      await adminPage.evaluate(async (id) => {
        await fetch(`/api/admin/cars/${id}`, { method: 'DELETE', credentials: 'include' });
      }, qaCar.id);

      await adminCtx.close();
    }

    const failed = results.filter((r) => !r.pass);
    console.log(`\n3D/Motion QA Summary: ${results.length - failed.length}/${results.length} checks passed.`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    apiProc.kill('SIGTERM');
    webProc.kill('SIGTERM');
    adminProc.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
