const { test, expect } = require('@playwright/test');

test('one-phone duel shows private handoffs, tug progress, and a replay', async ({ page }) => {
  await page.goto('/');
  await page.locator('.home-mode[data-m="duel"]').click();
  await page.locator('#n0').fill('Ada');
  await page.locator('#n1').fill('Bo');
  await page.locator('#n button[data-v="3"]').click();
  await page.locator('#go').click();

  for (let turn = 0; turn < 6; turn++) {
    const player = turn % 2;
    const handoff = page.locator(`.handoff-screen.player-${player}`);
    await expect(handoff).toBeVisible();
    await expect(handoff.locator('.handoff h1')).toHaveText(player === 0 ? 'Ada' : 'Bo');
    await expect(handoff.locator('.question')).toHaveCount(0);
    await handoff.locator('#ready').click();
    await expect(page.locator('.duel-tug')).toBeVisible();
    await expect(page.locator('.duel-tug-names')).toContainText(player === 0 ? 'Ada' : 'Bo');
    await page.locator('.tile').first().click();
    await page.locator('#next').click();
  }

  await expect(page.locator('.duel-final')).toBeVisible();
  await expect(page.locator('.duel-replay-turn')).toHaveCount(6);
  await expect(page.locator('#again')).toHaveText('Omkamp');
  await page.locator('#again').click();
  await expect(page.locator('.handoff-screen.player-0')).toBeVisible();
});
