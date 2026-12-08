import { test, expect } from '@playwright/test';

test('desktop rail, workspace search and persisted dark theme remain usable', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveClass(/sidebar-collapsed/);
  await page.getByRole('button', { name: 'Medicine inventory', exact: true }).click();
  await expect(page.locator('#workspace-main h1')).toHaveText('Medicine inventory');
  await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
  await expect(page.locator('.workspace')).not.toHaveClass(/sidebar-collapsed/);
  await page.getByRole('button', { name: 'Search workspace', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('Medicine X');
  await dialog.getByRole('button', { name: /Medicine X/ }).click();
  await expect(page.getByLabel('Search records')).toHaveValue('Medicine X');
  await expect(page.locator('tbody tr')).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle color theme', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveClass(/theme-dark/);
  await page.reload();
  await expect(page.locator('.workspace')).toHaveClass(/theme-dark/);
  await page.getByRole('button', { name: 'Search workspace', exact: true }).click();
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    'rgb(39, 40, 44)',
  );
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Search workspace', exact: true })).toBeFocused();
});

test('mobile navigation, complete inventory cards, filter sheets and theme preferences', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/lab/inventory');
  const bottom = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(bottom.getByRole('button', { name: 'Inventory', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('tbody tr').first().getByRole('cell')).toHaveCount(9);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Mobile filter by facility').selectOption('fac-a');
  await sheet.getByRole('button', { name: 'Show results' }).click();
  await expect(page.getByLabel('Filter by facility', { exact: true })).toHaveValue('fac-a');
  await page.getByRole('button', { name: 'Add batch', exact: true }).click();
  await expect(sheet.getByLabel('Lot identifier')).toBeVisible();
  expect(await sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(800);
  await page.keyboard.press('Escape');
  await bottom.getByRole('button', { name: 'More', exact: true }).click();
  await expect(sheet.getByRole('navigation').getByRole('button')).toHaveCount(14);
  await sheet.getByRole('button', { name: 'Settings & profile', exact: true }).click();
  await page.getByRole('button', { name: 'Midnight', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveClass(/theme-dark/);
  await bottom.getByRole('button', { name: 'More', exact: true }).click();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(
    true,
  );
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
