const { test, expect } = require('@playwright/test');

test('topic levels use only the latest 30 local answers', async ({ page }) => {
  await page.goto('/');
  const history = Array.from({ length: 35 }, (_, index) => ({ topic: 'historie', ok: index < 30, at: index }));
  await page.evaluate(records => localStorage.setItem('quizjagten-topic-progress-v1', JSON.stringify(records)), history);
  const progress = await page.evaluate(() => trainingProgressSnapshot().historie);
  expect(progress.attempts).toBe(30);
  expect(progress.accuracy).toBe(83);
  expect(progress.label).toBe('Kender');
});

test('a training session shows the topics whose level increased', async ({ page }) => {
  const response = await page.request.get('/questions.json');
  const questions = await response.json();
  await page.goto('/');
  await page.locator('.home-mode[data-m="traen"]').click();
  for (const chip of await page.locator('#kats .chip').all()) {
    if (await chip.getAttribute('data-k') !== 'historie') await chip.click();
  }
  await page.locator('#n button[data-v="5"]').click();
  await page.locator('#go').click();

  for (let index = 0; index < 5; index++) {
    const text = await page.locator('.question').innerText();
    const question = questions.find(item => item.spoergsmaal === text);
    expect(question).toBeTruthy();
    await page.locator('.tile').filter({ hasText: question.korrekt }).first().click();
    await page.locator('#next').click();
  }

  await expect(page.locator('.training-progress-result')).toContainText('Historie: Begynder → Ekspert');
  await expect(page.locator('.training-progress-result .training-topic')).toHaveCount(9);
});
