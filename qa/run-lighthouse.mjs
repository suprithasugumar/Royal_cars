import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const serverRoot = path.join(repoRoot, 'server');
const webRoot = path.join(repoRoot, 'web');

const API_PORT = 4094;
const WEB_PORT = 4194;
const CHROME_PORT = 9231;

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('Chrome/Edge not found');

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

async function main() {
  const userDataDir = path.join(__dirname, '.lh-chrome-profile');
  fs.rmSync(userDataDir, { recursive: true, force: true });
  fs.mkdirSync(userDataDir, { recursive: true });

  const apiProc = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverRoot,
    env: { ...process.env, PORT: String(API_PORT), CORS_ORIGINS: `http://localhost:${WEB_PORT}` },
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
  const chromeProc = spawn(
    executablePath,
    [
      `--remote-debugging-port=${CHROME_PORT}`,
      `--user-data-dir=${userDataDir}`,
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'pipe' }
  );

  const cleanup = () => {
    try {
      apiProc.kill();
    } catch {}
    try {
      webProc.kill();
    } catch {}
    try {
      chromeProc.kill();
    } catch {}
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  };
  process.on('exit', cleanup);

  try {
    await waitForHttp(`http://localhost:${API_PORT}/api/health`);
    await waitForHttp(`http://localhost:${WEB_PORT}/`);
    await waitForHttp(`http://localhost:${CHROME_PORT}/json/version`);

    const carsJson = await (await fetch(`http://localhost:${API_PORT}/api/cars?limit=1`)).json();
    const firstCarId = carsJson?.data?.[0]?.id;

    const targets = [
      { page: 'Home', url: `http://localhost:${WEB_PORT}/` },
      { page: 'Car Stock', url: `http://localhost:${WEB_PORT}/cars` },
      { page: 'Car Detail', url: `http://localhost:${WEB_PORT}/cars/${firstCarId}` },
    ];

    const scores = [];
    for (const target of targets) {
      for (const formFactor of ['mobile', 'desktop']) {
        const res = await lighthouse(target.url, {
          port: CHROME_PORT,
          output: 'json',
          logLevel: 'error',
          onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
          formFactor,
          screenEmulation:
            formFactor === 'desktop'
              ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }
              : { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
          throttlingMethod: 'simulate',
        });
        const cats = res?.lhr?.categories ?? {};
        const audits = res?.lhr?.audits ?? {};
        const failingAudits = Object.values(audits)
          .filter((a) => a.score !== null && a.score < 0.9 && ['diagnostics', 'metrics'].includes(a.details?.type) === false)
          .map((a) => ({ id: a.id, title: a.title, score: a.score, displayValue: a.displayValue }));
        const entry = {
          page: target.page,
          formFactor,
          performance: Math.round((cats.performance?.score ?? 0) * 100),
          accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
          bestPractices: Math.round((cats['best-practices']?.score ?? 0) * 100),
          seo: Math.round((cats.seo?.score ?? 0) * 100),
          failingAudits,
        };
        scores.push(entry);
        console.log('[LIGHTHOUSE]', JSON.stringify({ ...entry, failingCount: failingAudits.length }));
      }
    }

    fs.writeFileSync(path.join(__dirname, 'lighthouse-results.json'), JSON.stringify(scores, null, 2), 'utf8');
    return 0;
  } finally {
    cleanup();
  }
}

main()
  .then((code) => process.exit(code ?? 0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
