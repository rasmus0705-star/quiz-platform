const { test, expect } = require('@playwright/test');

test('Quizmaster reveals answers, awards a team, and supports long-press undo', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-read-aloud').click();
  await page.locator('[data-read="qm"]').click();
  await page.locator('#teams input').nth(0).fill('Ravens');
  await page.locator('#teams input').nth(1).fill('Wolves');
  await page.locator('#go').click();
  await expect(page.locator('#qm-reveal')).toBeVisible();
  await expect(page.locator('.qm-tug')).toBeVisible();
  await page.locator('#qm-reveal').click();
  await expect(page.locator('.qm-correct')).toBeVisible();
  const award = page.locator('.qm-award').nth(0);
  const points = Number((await award.locator('small').textContent()).match(/\d+/)[0]);
  await award.click();
  await expect(award.locator('b')).toHaveText(String(points));
  const box = await award.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(750);
  await page.mouse.up();
  await expect(award.locator('b')).toHaveText('0');
});

test('Quizmaster uses mini standings for more than two teams', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-read-aloud').click();
  await page.locator('[data-read="qm"]').click();
  await page.locator('#add').click();
  await page.locator('#go').click();
  await expect(page.locator('#qm-reveal')).toBeVisible();
  await expect(page.locator('.qm-bubbles .qm-bubble')).toHaveCount(3);
});
