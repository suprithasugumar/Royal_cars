import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.join(__dirname, 'change-screenshots');
fs.mkdirSync(outDir, { recursive: true });

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('Chrome/Edge executable not found');

const phaseArg = process.argv.find((a) => a.startsWith('--phase='));
const phase = phaseArg ? phaseArg.split('=')[1] : 'before';
const emailArg = process.argv.find((a) => a.startsWith('--email='));
const email = emailArg ? emailArg.split('=')[1] : 'rajesh@royalcars.in';

async function main() {
  const carsRes = await fetch('http://localhost:4000/api/cars?limit=1');
  const carsJson = await carsRes.json();
  const carId = carsJson?.data?.[0]?.id;
  if (!carId) throw new Error('No cars found in API');

  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    // Capture Admin auth once
    const authCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const authPage = await authCtx.newPage();
    await authPage.goto('http://localhost:5174/login', { waitUntil: 'networkidle' });
    await authPage.fill('input[type="email"]', email);
    await authPage.fill('input[type="password"]', 'ChangeMe123!');
    await Promise.all([
      authPage.waitForURL('http://localhost:5174/'),
      authPage.click('button[type="submit"]'),
    ]);
    const storageState = await authCtx.storageState();
    await authCtx.close();

    for (const scheme of ['light', 'dark']) {
      // Customer Web (after phase uses explicit rc-theme toggle as well as colorScheme emulation)
      const wCtx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: scheme,
      });
      const wPage = await wCtx.newPage();
      if (phase === 'after') {
        await wPage.addInitScript((s) => {
          window.localStorage.setItem('rc-theme', s);
        }, scheme);
      }

      for (const route of [
        { key: 'home', path: '/' },
        { key: 'contact', path: '/contact' },
        { key: 'car-detail', path: `/cars/${carId}` },
      ]) {
        await wPage.goto(`http://localhost:5173${route.path}`, { waitUntil: 'networkidle' });
        await wPage.waitForTimeout(250);
        await wPage.screenshot({
          path: path.join(outDir, `${phase}-${route.key}-${scheme}.png`),
          fullPage: true,
        });
      }
      await wCtx.close();

      // Admin Settings
      const aCtx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: scheme,
        storageState,
      });
      const aPage = await aCtx.newPage();
      if (phase === 'after') {
        await aPage.addInitScript((s) => {
          window.localStorage.setItem('rc-theme', s);
        }, scheme);
      }
      await aPage.goto('http://localhost:5174/settings', { waitUntil: 'networkidle' });
      await aPage.waitForTimeout(250);
      await aPage.screenshot({
        path: path.join(outDir, `${phase}-admin-settings-${scheme}.png`),
        fullPage: true,
      });
      await aCtx.close();
    }

    console.log(`Captured ${phase} comparison screenshots cleanly in qa/change-screenshots/`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
