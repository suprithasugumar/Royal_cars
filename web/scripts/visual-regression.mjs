import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(webRoot, '..');
const serverRoot = path.join(repoRoot, 'server');

const API_PORT = 4099;
const WEB_PORT = 4173;
const SCREENSHOT_DIR =
  process.env.SCREENSHOT_DIR || path.join(webRoot, '.visual-screenshots');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('No Chromium/Chrome/Edge binary found for visual regression check.');
  process.exit(1);
}

const VIEWPORTS = [
  { name: '360-portrait', width: 360, height: 800, screenshot: false },
  { name: '360-landscape', width: 800, height: 360, screenshot: false },
  { name: '390-portrait', width: 390, height: 844, screenshot: true },
  { name: '390-landscape', width: 844, height: 390, screenshot: false },
  { name: '768-portrait', width: 768, height: 1024, screenshot: true },
  { name: '768-landscape', width: 1024, height: 768, screenshot: false },
  { name: '1024-desktop', width: 1024, height: 768, screenshot: true },
  { name: '1280-desktop', width: 1280, height: 800, screenshot: false },
  { name: '1440-desktop', width: 1440, height: 900, screenshot: true },
  { name: '1920-desktop', width: 1920, height: 1080, screenshot: false },
];

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait and retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const apiProc = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverRoot,
    env: {
      ...process.env,
      PORT: String(API_PORT),
      CORS_ORIGINS: `http://localhost:${WEB_PORT}`,
    },
    stdio: 'pipe',
  });

  const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  const webProc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(WEB_PORT), '--strictPort'],
    {
      cwd: webRoot,
      env: {
        ...process.env,
        VITE_API_ORIGIN: `http://localhost:${API_PORT}`,
      },
      stdio: 'pipe',
    }
  );

  const cleanup = () => {
    apiProc.kill();
    webProc.kill();
  };
  process.on('exit', cleanup);

  let browser;
  try {
    await waitForHttp(`http://localhost:${API_PORT}/api/health`);
    await waitForHttp(`http://localhost:${WEB_PORT}/`);

    const carsRes = await fetch(`http://localhost:${API_PORT}/api/cars?limit=1`);
    const carsJson = await carsRes.json();
    const firstCarId = carsJson?.data?.[0]?.id;
    if (!firstCarId) {
      throw new Error('No seeded car found to test /cars/:id');
    }

    const routes = [
      { key: 'home', path: '/' },
      { key: 'cars', path: '/cars' },
      { key: 'car-detail', path: `/cars/${firstCarId}` },
      { key: 'sell', path: '/sell' },
      { key: 'contact', path: '/contact' },
      { key: 'not-found', path: '/nonexistent-page' },
    ];

    browser = await chromium.launch({
      executablePath,
      headless: true,
    });

    const failures = [];

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 400 && !res.url().includes('/nonexistent')) {
          pageErrors.push(`HTTP ${res.status()} ${res.url()}`);
        }
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          pageErrors.push(msg.text());
        }
      });

      for (const route of routes) {
        const url = `http://localhost:${WEB_PORT}${route.path}`;
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);

        const metrics = await page.evaluate(() => {
          const docEl = document.documentElement;
          const body = document.body;
          return {
            innerWidth: window.innerWidth,
            scrollWidth: Math.max(docEl.scrollWidth, body.scrollWidth),
          };
        });

        if (metrics.scrollWidth > metrics.innerWidth) {
          failures.push(
            `[OVERFLOW] ${route.path} at ${vp.name} (${vp.width}x${vp.height}): scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
          );
        }

        if (vp.screenshot) {
          const outFile = path.join(SCREENSHOT_DIR, `${route.key}-${vp.width}.png`);
          await page.screenshot({ path: outFile, fullPage: true });
        }
      }

      if (pageErrors.length > 0) {
        failures.push(`[CONSOLE/PAGE ERROR] at ${vp.name}: ${pageErrors.join(' | ')}`);
      }

      await context.close();
    }

    if (failures.length > 0) {
      console.error('Visual regression checks failed:\n' + failures.join('\n'));
      return 1;
    }
    console.log(
      `Visual regression passed: ${routes.length} routes x ${VIEWPORTS.length} viewports (0 horizontal overflows, 0 console/page errors). Screenshots saved to ${SCREENSHOT_DIR}`
    );
    return 0;
  } finally {
    if (browser) await browser.close();
    cleanup();
  }
}

main()
  .then((code) => process.exit(code ?? 0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
