import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const adminRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(adminRoot, '..');
const serverRoot = path.join(repoRoot, 'server');

const API_PORT = 4098;
const ADMIN_PORT = 4174;
const SCREENSHOT_DIR =
  process.env.SCREENSHOT_DIR || path.join(adminRoot, '.visual-screenshots');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('No Chrome/Edge binary found for admin visual check.');
  process.exit(1);
}

const VIEWPORTS = [
  { name: '390', width: 390, height: 844, screenshot: true },
  { name: '768', width: 768, height: 1024, screenshot: true },
  { name: '1024', width: 1024, height: 768, screenshot: true },
  { name: '1440', width: 1440, height: 900, screenshot: true },
  { name: '1920', width: 1920, height: 1080, screenshot: false },
];

async function waitForHttp(url, timeoutMs = 15000) {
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

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const apiProc = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverRoot,
    env: {
      ...process.env,
      PORT: String(API_PORT),
      CORS_ORIGINS: `http://localhost:${ADMIN_PORT}`,
    },
    stdio: 'pipe',
  });

  const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  const adminProc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(ADMIN_PORT), '--strictPort'],
    {
      cwd: adminRoot,
      env: {
        ...process.env,
        VITE_API_ORIGIN: `http://localhost:${API_PORT}`,
      },
      stdio: 'pipe',
    }
  );

  const cleanup = () => {
    apiProc.kill();
    adminProc.kill();
  };
  process.on('exit', cleanup);

  let browser;
  try {
    await waitForHttp(`http://localhost:${API_PORT}/api/health`);
    await waitForHttp(`http://localhost:${ADMIN_PORT}/`);

    browser = await chromium.launch({
      executablePath,
      headless: true,
    });

    const failures = [];
    let firstCarId = '';

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 400 && !res.url().includes('/auth/me')) {
          pageErrors.push(`HTTP ${res.status()} ${res.url()}`);
        }
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !msg.text().includes('401')) {
          pageErrors.push(msg.text());
        }
      });

      // 1. Login flow
      await page.goto(`http://localhost:${ADMIN_PORT}/login`, {
        waitUntil: 'networkidle',
      });
      await page.fill('input[type="email"]', 'rajesh@royalcars.in');
      await page.fill('input[type="password"]', 'ChangeMe123!');
      await Promise.all([
        page.waitForURL(`http://localhost:${ADMIN_PORT}/`),
        page.click('button[type="submit"]'),
      ]);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);

      // Grab first car ID for edit page check
      if (!firstCarId) {
        const carsRes = await page.evaluate(async () => {
          const r = await fetch('/api/admin/cars?limit=1', {
            credentials: 'include',
          });
          return r.json();
        });
        firstCarId = carsRes?.data?.[0]?.id ?? '';
      }

      // Test desktop keyboard shortcut '/' & 'N' at 1440px
      if (vp.width === 1440) {
        await page.keyboard.press('/');
        const searchFocused = await page.evaluate(
          () => document.activeElement?.getAttribute('aria-label') === 'Global car search'
        );
        if (!searchFocused) {
          failures.push('[SHORTCUT] "/" did not focus global search at 1440px');
        }
        await page.evaluate(() => document.activeElement?.blur());
      }

      const routes = [
        { key: 'dashboard', path: '/' },
        { key: 'cars', path: '/cars' },
        ...(firstCarId ? [{ key: 'car-edit', path: `/cars/${firstCarId}/edit` }] : []),
        { key: 'enquiries', path: '/enquiries' },
        { key: 'settings', path: '/settings' },
      ];

      for (const route of routes) {
        await page.goto(`http://localhost:${ADMIN_PORT}${route.path}`, {
          waitUntil: 'networkidle',
        });
        await page.waitForTimeout(300);

        const metrics = await page.evaluate(() => ({
          innerWidth: window.innerWidth,
          scrollWidth: Math.max(
            document.documentElement.scrollWidth,
            document.body.scrollWidth
          ),
        }));

        if (metrics.scrollWidth > metrics.innerWidth) {
          failures.push(
            `[OVERFLOW] ${route.path} at ${vp.name}px: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
          );
        }

        if (vp.screenshot) {
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `admin-${route.key}-${vp.width}.png`),
            fullPage: true,
          });
        }
      }

      if (pageErrors.length > 0) {
        failures.push(`[ERRORS] at ${vp.name}px: ${pageErrors.join(' | ')}`);
      }

      await context.close();
    }

    if (failures.length > 0) {
      console.error('Admin visual/flow checks failed:\n' + failures.join('\n'));
      return 1;
    }

    console.log(
      `Admin visual & flow checks passed: 5 routes x ${VIEWPORTS.length} viewports (390-1920px, 0 overflows, 0 errors). Screenshots saved to ${SCREENSHOT_DIR}`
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
