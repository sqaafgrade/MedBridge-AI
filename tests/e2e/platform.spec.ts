import { test, expect } from '@playwright/test';
test('landing, read-only demo, evidence and navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Essential medicines/ })).toBeVisible();
  await page.getByRole('link', { name: 'Explore demo', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Network intelligence', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('SIMULATED WORKSPACE', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Stockout intelligence', exact: true }).click();
  await page
    .getByRole('button', { name: 'View evidence for Medicine X at Facility A', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Calculation evidence', { exact: true })).toBeVisible();
  await expect(page.getByText('1.5', { exact: true }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  for (const item of [
    'Expiry intelligence',
    'Smart redistribution',
    'Procurement planning',
    'Facility network',
    'Medicine inventory',
    'Transfer proposals',
    'What-if simulator',
    'Reports & analytics',
    'Notifications',
    'Audit history',
    'Settings & profile',
  ]) {
    await page.getByRole('button', { name: item, exact: true }).first().click();
    await expect(page.locator('#workspace-main h1')).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Add batch', exact: true })).toHaveCount(0);
  await expect(page.locator('.workspace')).toHaveClass(/theme-light/);
  await page.getByRole('button', { name: 'Toggle color theme', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveClass(/theme-dark/);
  await page.getByRole('button', { name: 'Toggle color theme', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveClass(/theme-light/);
  expect(errors).toEqual([]);
});
test('isolated rehearsal: submit, separate approvals, dispatch, receive, audit and reset', async ({
  page,
}) => {
  await page.goto('/lab/redistribution');
  await expect(page.getByText('BROWSER REHEARSAL', { exact: true })).toBeVisible();
  await page.getByLabel('Search redistribution recommendations').fill('Medicine X');
  const allocation = page
    .locator('.allocation-row')
    .filter({ hasText: 'Medicine X' })
    .filter({ hasText: 'Facility B' })
    .filter({ hasText: 'Facility A' })
    .first();
  await allocation.click();
  await expect(page.getByText('Donor ending stock / required reserve')).toBeVisible();
  await page.getByRole('button', { name: 'Submit for simulated approval' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 40000 });
  await page.getByRole('button', { name: 'Transfer proposals', exact: true }).click();
  await expect(page.getByText('0 of 2 distinct approvals', { exact: false })).toBeVisible();
  await page.getByLabel('Simulated actor').selectOption('donor');
  await page.getByRole('button', { name: 'Approve donor', exact: true }).click();
  await expect(page.getByText('donor approved', { exact: false })).toBeVisible({ timeout: 40000 });
  await page.getByLabel('Simulated actor').selectOption('receiver');
  await page.getByRole('button', { name: 'Approve receiver', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Simulate dispatch' })).toBeVisible({
    timeout: 40000,
  });
  await page.getByLabel('Simulated actor').selectOption('donor');
  await page.getByRole('button', { name: 'Simulate dispatch' }).click();
  await expect(page.getByRole('button', { name: 'Simulate receipt' })).toBeVisible({
    timeout: 40000,
  });
  await page.getByLabel('Simulated actor').selectOption('receiver');
  await page.getByRole('button', { name: 'Simulate receipt' }).click();
  await expect(page.getByRole('button', { name: 'Inspect audit' })).toBeVisible({ timeout: 40000 });
  await page.getByRole('button', { name: 'Inspect audit' }).click();
  await expect(page.getByText('proposal · receive', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Settings & profile', exact: true }).click();
  await page.getByRole('button', { name: 'Reset browser rehearsal', exact: true }).click();
  await page.getByRole('button', { name: 'Reset rehearsal', exact: true }).click();
  await expect(page.getByText('Browser rehearsal reset to the original fixture.')).toBeVisible();
});
test('scenario controls, CSV validation and deterministic explanation', async ({ page }) => {
  await page.goto('/lab/simulator');
  await page.getByRole('slider', { name: 'Demand multiplier', exact: true }).press('Home');
  for (let i = 0; i < 15; i++)
    await page.getByRole('slider', { name: 'Demand multiplier', exact: true }).press('ArrowRight');
  await page.getByLabel('Facility closure', { exact: true }).selectOption('fac-b');
  await page.getByRole('button', { name: 'Run scenario comparison' }).click();
  await expect(page.getByText('Scenario results · projected, not observed')).toBeVisible({
    timeout: 60000,
  });
  await page.getByRole('button', { name: 'Medicine inventory', exact: true }).click();
  await page.getByRole('button', { name: 'Import CSV', exact: true }).click();
  await page
    .getByLabel('CSV inventory data')
    .fill(
      'id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status\nnew,fac-a,med-x,TEST,2027-01-01,-2,100,usable',
    );
  await page.getByRole('button', { name: 'Validate and preview' }).click();
  await expect(page.getByText('Row 2: Invalid field or unknown facility/SKU.')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'AI decision center', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Operational constraints', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Projected unmet units avoided', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Explain this decision' }).click();
  await expect(
    page.getByText('Deterministic rehearsal · current inventory', { exact: true }),
  ).toBeVisible({ timeout: 30000 });
});
test('unauthorized APIs, public write isolation, CSRF and offline sign in', async ({
  page,
  request,
}) => {
  const response = await request.get('/api/inventory');
  expect(response.status()).toBe(401);
  const body = await response.json();
  expect(body.code).toBe('UNAUTHENTICATED');
  expect(body.requestId).toBeTruthy();
  expect((await request.post('/api/proposals', { data: {} })).status()).toBe(403);
  await page.goto('/workspace');
  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole('button', { name: 'Continue with Google', exact: true }),
  ).toBeEnabled();
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Continue with Google', exact: true }).click();
  await expect(page.locator('.feedback[role=alert]')).toContainText('offline');
});
for (const width of [360, 390, 768, 1024, 1440, 1920])
  test(`responsive layouts, keyboard and reduced motion at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Essential medicines/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `artifacts/landing-${width}.png`, fullPage: true });
    await page.goto('/demo');
    await expect(
      page.getByRole('heading', { name: 'Network intelligence', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `artifacts/workspace-${width}.png`, fullPage: true });
    if (width < 768) {
      await page
        .getByRole('navigation', { name: 'Mobile navigation' })
        .getByRole('button', { name: 'More', exact: true })
        .click();
      await page.getByRole('button', { name: 'Medicine inventory', exact: true }).click();
    } else await page.getByRole('button', { name: 'Medicine inventory', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Medicine inventory', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByLabel('Search records', { exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeFocused();
  });
