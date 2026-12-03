const { test, expect } = require('@playwright/test');

test('host can configure a game-night plan in Danish and English', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?debug=1');
  await page.locator('.home-primary[data-m="host"]').click();
  await expect(page.locator('#game-night-enabled')).toBeVisible();
  await expect(page.locator('#game-night-options')).toBeHidden();
  await page.locator('#game-night-enabled').check();
  await expect(page.locator('#game-night-options')).toBeVisible();
  await expect(page.locator('#game-night-duration option')).toHaveCount(3);
  await page.locator('#game-night-duration').selectOption('45');
  await expect(page.locator('#game-night-quiz')).toBeChecked();
  await expect(page.locator('#game-night-timeline')).toBeVisible();
  await expect(page.locator('#game-night-timeline-hint')).not.toBeEmpty();
  expect(errors).toEqual([]);

  await page.goto('/?debug=1');
  await page.locator('.home-language [data-lang="en"]').click();
  await page.locator('.home-primary[data-m="host"]').click();
  await expect(page.locator('#game-night-title')).toHaveText('Plan a game night');
  await page.locator('#game-night-enabled').check();
  await expect(page.locator('label[for="game-night-duration"]')).toHaveText('Duration');
  await expect(page.locator('#game-night-duration option')).toHaveText(['20 minutes', '45 minutes', '90 minutes']);
  expect(errors).toEqual([]);
});
