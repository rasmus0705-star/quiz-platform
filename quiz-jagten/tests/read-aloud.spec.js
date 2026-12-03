const { test, expect } = require('@playwright/test');

test('read-aloud game can enable a separate per-player +1 tally', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-read-aloud').click();
  await page.locator('[data-read="spoerg"]').click();
  await page.locator('#add').click();
  await page.locator('#add').click();
  await page.locator('#pl input').nth(0).fill('Ada');
  await page.locator('#pl input').nth(1).fill('Bo');
  await expect(page.locator('.manual-counter-option input')).not.toBeChecked();
  await page.locator('.manual-counter-option input').check();
  await page.locator('#go').click();

  await expect(page.locator('.counter-plus')).toHaveCount(2);
  await page.locator('.counter-plus[data-player="1"]').click();
  await expect(page.locator('#score-value-1')).toHaveText('1');
  await expect(page.locator('.turnname')).toHaveText('Ada');
  await page.locator('#end').click();
  await expect(page.locator('.board li').first()).toContainText('Bo');
  await expect(page.locator('.board li').first()).toContainText('1');
});
