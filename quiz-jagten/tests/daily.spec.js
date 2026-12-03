const { test, expect } = require('@playwright/test');

test('daily quiz is the same for different question histories', async ({ browser }) => {
  const histories = [
    Array.from({ length: 300 }, (_, index) => `old-a-${index}`),
    Array.from({ length: 300 }, (_, index) => `old-b-${index}`),
  ];
  const contexts = await Promise.all(histories.map(async history => {
    const context = await browser.newContext();
    await context.addInitScript(ids => localStorage.setItem('quizjagten-question-history-v1', JSON.stringify(ids)), history);
    return context;
  }));
  const pages = await Promise.all(contexts.map(context => context.newPage()));
  const sets = [];
  for (const page of pages) {
    await page.goto('/');
    await expect(page.locator('#home-join-form')).toBeVisible();
    sets.push(await page.evaluate(() => dailyQuestions().map(question => question.id)));
  }
  expect(sets[0]).toHaveLength(10);
  expect(new Set(sets[0]).size).toBe(10);
  expect(sets[1]).toEqual(sets[0]);
  await Promise.all(contexts.map(context => context.close()));
});

test('daily results show a streak number and ten shareable colored squares', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: async payload => { window.__dailyShareText = payload.text; },
  }));
  await page.goto('/');
  await page.locator('.home-daily-card [data-m="dag"]').click();
  for (let index = 0; index < 10; index++) {
    await expect(page.locator('.question')).toBeVisible();
    await page.locator('.tile').first().click();
    await page.locator('#next').click();
  }
  await expect(page.locator('.grid-share')).toBeVisible();
  await page.locator('#share').click();
  await expect.poll(() => page.evaluate(() => window.__dailyShareText || '')).toMatch(/Quizjagten #1 · \d+\/10/);
  const shared = await page.evaluate(() => window.__dailyShareText);
  expect(shared.match(/🟩|🟥/gu)).toHaveLength(10);
});
