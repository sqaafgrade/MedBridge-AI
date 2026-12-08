import { test, expect } from '@playwright/test';
test('inventory creation, CSV commit, quarantine, export and notifications', async ({ page }) => {
  await page.goto('/lab/inventory');
  await page.getByRole('button', { name: 'Add batch', exact: true }).click();
  await page.getByLabel('Lot identifier', { exact: true }).fill('QA-LOT');
  await page.getByLabel('On-hand units', { exact: true }).fill('10');
  await page.getByLabel('Unit cost (paise)', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Save batch and recalculate' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 60000 });
  await page.getByLabel('Search records', { exact: true }).fill('QA-LOT');
  await expect(page.locator('tbody')).toContainText('QA-LOT');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('quarantined');
  await page.getByRole('button', { name: 'Save batch and recalculate' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 60000 });
  await expect(page.locator('tbody')).toContainText('quarantined');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  expect((await download).suggestedFilename()).toContain('SIMULATED');
  await page.getByRole('button', { name: 'Import CSV', exact: true }).click();
  await page
    .getByLabel('CSV inventory data')
    .fill(
      'id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status\nqa-import,fac-a,med-x,QA-IMPORT,2027-12-05,10,100,usable',
    );
  await page.getByRole('button', { name: 'Validate and preview' }).click();
  await page.getByRole('button', { name: 'Commit 1 validated rows' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 60000 });
  await page.getByLabel('Search records').fill('QA-IMPORT');
  await expect(page.locator('tbody')).toContainText('QA-IMPORT');
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByRole('button', { name: 'Mark read', exact: true }).click();
  await expect(page.getByText(/· Read/)).toBeVisible();
});
test('map, route fallback, empty filters and chart data are interactive', async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /hydrat/i.test(m.text())) hydrationErrors.push(m.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/demo/risks');
  await page.getByLabel('Search records').fill('NO-SUCH-SKU');
  await expect(page.getByText('No matching records', { exact: true })).toBeVisible();
  await page.getByLabel('Search records').fill('Medicine X');
  await page.getByLabel('Filter by facility', { exact: true }).selectOption('fac-a');
  await page
    .getByRole('button', { name: 'View evidence for Medicine X at Facility A', exact: true })
    .click();
  await page.getByText('View accessible forecast data', { exact: true }).click();
  await expect(
    page.getByRole('dialog').getByRole('columnheader', { name: 'Unmet', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Facility network', exact: true }).click();
  await page.getByRole('button', { name: 'Geographic map', exact: true }).click();
  await expect(page.locator('.leaflet-map')).toBeVisible();
  await page.locator('.map-facility-marker').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.leaflet-popup')).toBeVisible();
  await expect(page.locator('.leaflet-popup')).toContainText('fictional location');
  await expect(
    page.getByRole('heading', { name: 'Transportation constraint matrix', exact: true }),
  ).toBeVisible();
  expect(hydrationErrors).toEqual([]);
});
