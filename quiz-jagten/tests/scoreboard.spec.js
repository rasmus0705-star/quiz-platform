const { test, expect } = require('@playwright/test');

test('scoreboard supports 1–12 players, wide layouts, resize, and hidden pause', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1920, height: 800 });
  await page.goto('/scoreboard.html?debug=1');
  await expect.poll(() => page.evaluate(() => !!window.QJScoreboardDebug)).toBe(true);
  const setVisual = (visual, count) => page.evaluate(({ visual, count }) => {
    const d = window.QJScoreboardDebug;
    d.setPlayers(count);
    d.setVisual(visual);
    d.nextRound();
  }, { visual, count });
  for (const visual of ['bubbles', 'rockets', 'tug', 'cores', 'mountain']) {
    for (const count of [1, 12]) {
      await setVisual(visual, count);
      await page.waitForTimeout(120);
      const state = await page.evaluate(() => window.QJScoreboardDebug.state());
      expect(state.players).toBe(count);
      expect(state.colors).toHaveLength(count);
      expect(new Set(state.colors).size).toBe(count);
    }
  }
  await page.evaluate(() => window.QJScoreboardDebug.setVisual('rockets'));
  await expect.poll(() => page.evaluate(() => window.QJScoreboardDebug.state().horizontalRockets)).toBe(true);
  await page.setViewportSize({ width: 800, height: 1000 });
  await expect.poll(() => page.evaluate(() => window.QJScoreboardDebug.state().horizontalRockets)).toBe(false);
  await page.setViewportSize({ width: 1920, height: 800 });
  await page.evaluate(() => window.QJScoreboardDebug.setVisual('cores'));
  const coreY = await page.evaluate(() => window.QJScoreboardDebug.state().coreCells.map(cell => cell.y));
  expect(new Set(coreY).size).toBe(1);
  const canvas = page.locator('canvas');
  await canvas.evaluate(node => { node.style.display = 'none'; });
  await expect.poll(() => page.evaluate(() => window.QJScoreboardDebug.state().visible)).toBe(false);
  await expect.poll(() => page.evaluate(() => window.QJScoreboardDebug.state().animating)).toBe(false);
  await canvas.evaluate(node => { node.style.display = ''; });
  await expect.poll(() => page.evaluate(() => window.QJScoreboardDebug.state().animating)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => { const d = window.QJScoreboardDebug; d.setPlayers(12); d.setVisual('cores'); d.nextRound(); });
  await page.waitForTimeout(2800);
  expect(await page.evaluate(() => window.QJScoreboardDebug.state().particles)).toBe(0);
  await page.waitForTimeout(180);
  expect(errors).toEqual([]);
});
