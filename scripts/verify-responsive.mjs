import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const origin = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const sections = [
  'overview',
  'risks',
  'expiry',
  'redistribution',
  'procurement',
  'intelligence',
  'facilities',
  'inventory',
  'transfers',
  'simulator',
  'reports',
  'notifications',
  'audit',
  'settings',
];
const widths = [360, 390, 768, 1024, 1440, 1920];
const browser = await chromium.launch();
const page = await browser.newPage({ reducedMotion: 'reduce' });
const errors = [],
  checks = [];
page.on('pageerror', (e) => errors.push(e.message));
mkdirSync('artifacts', { recursive: true });
for (const width of widths) {
  await page.setViewportSize({ width, height: 900 });
  for (const route of [
    '/',
    '/login',
    '/access',
    '/page-not-found',
    '/workspace',
    ...sections.map((s) => '/demo/' + s),
    ...sections.map((s) => '/lab/' + s),
  ]) {
    await page.goto(origin + route);
    if (route === '/workspace') {
      await page.waitForURL('**/login');
      await page.waitForFunction(() => document.querySelector('.google-login')?.disabled === false);
    }
    await page.evaluate(() => document.fonts.ready);
    if (route.startsWith('/demo') || route.startsWith('/lab'))
      await page.waitForFunction(
        () => getComputedStyle(document.querySelector('.section-transition')).transform === 'none',
      );
    const layout = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    checks.push({
      width,
      route,
      ...layout,
      overflow: Math.max(layout.document, layout.body) > width + 1,
    });
    if (width === 360 && ['/demo/intelligence', '/demo/simulator', '/demo/reports'].includes(route))
      await page.screenshot({
        path: 'artifacts/mobile-' + route.split('/').at(-1) + '.png',
        fullPage: true,
      });
  }
}
await browser.close();
const report = {
  checks: checks.length,
  overflows: checks.filter((c) => c.overflow),
  errors,
  results: checks,
};
writeFileSync('artifacts/responsive-verification.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ checks: report.checks, overflows: report.overflows, errors }));
if (report.overflows.length || errors.length) process.exitCode = 1;
