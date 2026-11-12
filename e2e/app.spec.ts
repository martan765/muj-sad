import { expect, test } from '@playwright/test';

test('visits the app root url', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/tabs\/mapa$/);
  await expect(page.locator('ion-tab-bar')).toBeVisible();
});
