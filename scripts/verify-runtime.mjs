import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const origin = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const endpoints = [];
for (const route of ['/api/health', '/api/ready', '/api/inventory']) {
  const start = performance.now();
  try {
    const response = await fetch(origin + route, { signal: AbortSignal.timeout(25000) });
    endpoints.push({
      route,
      status: response.status,
      ms: Math.round(performance.now() - start),
      body: await response.json(),
    });
  } catch {
    endpoints.push({ route, status: 'timeout', ms: Math.round(performance.now() - start) });
  }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const timings = [];
for (let i = 0; i < 3; i++) {
  const start = performance.now();
  await page.goto(origin + '/demo');
  await page.locator('.chart-container svg').first().waitFor({ state: 'visible', timeout: 30000 });
  timings.push({ attempt: i + 1, readyMs: Math.round(performance.now() - start) });
}
// Capture settled chart and metric animations rather than intermediate values.
await page.waitForTimeout(1200);
await page.screenshot({ path: 'artifacts/final-workspace-desktop.png', fullPage: true });
await page.goto(origin + '/');
await page.getByRole('heading', { name: /Essential medicines/ }).waitFor();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'artifacts/final-landing-desktop.png', fullPage: true });
await browser.close();
const env = readFileSync('.env.local', 'utf8');
const url = env
  .split(/\r?\n/)
  .find((l) => l.startsWith('DATABASE_URL='))
  ?.slice('DATABASE_URL='.length);
let exposed = 0;
function scan(dir, secret) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, name.name);
    if (name.isDirectory()) scan(file, secret);
    else if (name.name.endsWith('.js') && readFileSync(file, 'utf8').includes(secret)) exposed++;
  }
}
if (url) {
  const password = decodeURIComponent(new URL(url).password);
  if (password) scan('.next/static', password);
}
const report = {
  endpoints,
  timings,
  errors,
  clientChunksContainingDatabasePassword: exposed,
  scope:
    'Local production standalone, warm cached public simulation; not a hosted performance guarantee.',
};
mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/runtime-verification.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
