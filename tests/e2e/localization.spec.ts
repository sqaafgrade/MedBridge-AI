import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import en from '../../src/lib/i18n/en.json' with { type: 'json' };
import hi from '../../src/lib/i18n/hi.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('language persists across refresh, login, demo navigation and the mobile menu', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('hi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.locator('h1')).toContainText('ज़रूरी दवाएँ');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'भाषा', exact: true })).toHaveValue('hi');
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Google से जारी रखें' })).toBeVisible();
  const session = await (await page.request.get('/api/auth/session')).json();
  const logout = await page.request.delete('/api/auth/session', {
    headers: { 'x-csrf-token': session.csrf, origin: new URL(page.url()).origin },
  });
  expect(logout.ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'भाषा', exact: true })).toHaveValue('hi');
  await page.goto('/demo');
  await expect(page.locator('h1')).toHaveText(hi['workspace.networkIntelligence']);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: hi['landing.openMenu'] }).click();
  await page.getByRole('combobox', { name: 'भाषा', exact: true }).selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('Essential medicines.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('switching languages preserves filters, table results and unsaved form values', async ({
  page,
}) => {
  await page.goto('/lab/risks');
  await page.getByLabel('Search records', { exact: true }).fill('Medicine X');
  await page.getByLabel('Filter by facility', { exact: true }).selectOption('fac-a');
  await page.getByLabel('Filter by risk', { exact: true }).selectOption('critical');
  const rowCount = await page.locator('tbody tr').count();
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('hi');
  await expect(page.getByLabel(hi['workspace.searchRecords'], { exact: true })).toHaveValue(
    'Medicine X',
  );
  await expect(page.getByLabel(hi['workspace.filterByFacility'], { exact: true })).toHaveValue(
    'fac-a',
  );
  await expect(page.getByLabel(hi['workspace.filterByRisk'], { exact: true })).toHaveValue(
    'critical',
  );
  await expect(page.locator('tbody tr')).toHaveCount(rowCount);
  await page.getByRole('button', { name: hi['workspace.medicineInventory'], exact: true }).click();
  await page.getByRole('button', { name: hi['workspace.addBatch'], exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', { name: hi['workspace.saveBatchAndRecalculate'], exact: true })
    .click();
  expect(
    await dialog
      .getByLabel(hi['workspace.lotIdentifier'], { exact: true })
      .evaluate((control: HTMLInputElement) => control.validationMessage),
  ).toMatch(/[\u0900-\u097F]/u);
  await dialog.getByLabel(hi['workspace.lotIdentifier'], { exact: true }).fill('QA हिन्दी 123');
  await dialog.getByLabel(hi['workspace.onHandUnits'], { exact: true }).fill('17');
  await dialog.getByRole('combobox', { name: 'भाषा', exact: true }).selectOption('en');
  await expect(dialog.getByLabel('Lot identifier', { exact: true })).toHaveValue('QA हिन्दी 123');
  await expect(dialog.getByLabel('On-hand units', { exact: true })).toHaveValue('17');
  await dialog.getByRole('combobox', { name: 'Language', exact: true }).selectOption('hi');
  await expect(dialog.getByLabel(hi['workspace.lotIdentifier'], { exact: true })).toHaveValue(
    'QA हिन्दी 123',
  );
  await page.keyboard.press('Escape');
});

test('all fourteen dashboard modules and responsive layouts render in Hindi without errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/demo');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('hi');
  const destinations = [
    'workspace.networkOverview',
    'landing.stockoutIntelligence',
    'landing.expiryIntelligence',
    'landing.smartRedistribution',
    'landing.procurementPlanning',
    'workspace.aiDecisionCenter',
    'workspace.facilityNetwork',
    'workspace.medicineInventory',
    'workspace.transferProposals',
    'workspace.whatIfSimulator',
    'workspace.reportsAnalytics',
    'workspace.notifications',
    'workspace.auditHistory',
    'workspace.settingsProfile',
  ] as (keyof typeof hi)[];
  for (const destination of destinations) {
    await page
      .getByRole('navigation', { name: hi['workspace.workspaceNavigation'] })
      .getByRole('button', { name: hi[destination], exact: true })
      .click();
    await expect(page.locator('#workspace-main h1')).toContainText(/[\u0900-\u097F]/u);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  expect(errors).toEqual([]);
});

test('existing decision explanations switch language while evidence and calculations stay unchanged', async ({
  page,
}) => {
  await page.goto('/lab/intelligence');
  const canonical = await page.locator('.evidence-facts').first().textContent();
  await page
    .getByRole('button', { name: en['workspace.explainThisDecision'], exact: true })
    .click();
  await expect(
    page.getByText(en['workspace.deterministicRehearsalCurrentInventory'], { exact: true }),
  ).toBeVisible();
  const hash = await page.locator('.ai-response details p.mono').last().textContent();
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('hi');
  await expect(
    page.getByText(hi['workspace.deterministicRehearsalCurrentInventory'], { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.ai-response h3')).toContainText(/[\u0900-\u097F]/u);
  await expect(page.locator('.ai-response details p.mono').last()).toHaveText(hash!);
  await page.getByRole('combobox', { name: 'भाषा', exact: true }).selectOption('en');
  await expect(page.locator('.evidence-facts').first()).toHaveText(canonical!);
  await expect(page.locator('.ai-response h3')).toContainText('Medicine X');
});

test('Hindi exports preserve inventory interchange and localize report headings', async ({
  page,
}) => {
  await page.goto('/demo/inventory');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('hi');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: hi['workspace.export'], exact: true }).click();
  const file = await download;
  const stream = await file.createReadStream();
  let csv = '';
  for await (const chunk of stream!) csv += chunk.toString();
  expect(csv).toContain('facilityId');
  expect(csv).toContain('fac-a');
  expect(csv).toContain('med-x');
  expect(csv).toContain('usable');
  expect(file.suggestedFilename()).toContain('SIMULATED');
  await page.getByRole('button', { name: hi['workspace.reportsAnalytics'], exact: true }).click();
  const reportDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: hi['shared.exportReport'], exact: true }).click();
  const report = await (await reportDownload).createReadStream();
  let reportCsv = '';
  for await (const chunk of report!) reportCsv += chunk.toString();
  expect(reportCsv).toContain('परिदृश्य');
  expect(reportCsv).toContain('कोई कार्रवाई नहीं');
});

test('clinical theme has no automated WCAG AA violations in English, Hindi and dark mode', async ({
  page,
}) => {
  for (const route of ['/', '/login', '/demo/risks']) {
    await page.goto(route);
    if (route === '/') {
      await expect(page.locator('.hero-copy')).toHaveCSS('opacity', '1');
      await expect(page.locator('.hero-visual')).toHaveCSS('opacity', '1');
    }
    const language = page.getByRole('combobox', { name: /^(Language|भाषा)$/, exact: true });
    for (const locale of ['en', 'hi']) {
      await language.first().selectOption(locale);
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect(
        result.violations.map((violation) => ({
          id: violation.id,
          nodes: violation.nodes.map((node) => node.target),
        })),
        `${route}:${locale}`,
      ).toEqual([]);
    }
  }
  await page.getByRole('button', { name: hi['workspace.toggleColorTheme'], exact: true }).click();
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    result.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => node.target),
    })),
  ).toEqual([]);
});
