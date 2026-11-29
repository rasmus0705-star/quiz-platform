const { test, expect } = require('@playwright/test');

test('friend challenge shows the ghost after every answer, replays, and shares a result', async ({ page }) => {
  const response = await page.request.get('/questions.json');
  const questions = await response.json();
  const ids = questions.slice(0, 10).map(question => question.id);
  const params = new URLSearchParams({ duel: ids.join(','), fra: 'Rasmus', r: '1010101010', t: '2000,2000,2000,2000,2000,2000,2000,2000,2000,2000' });
  await page.goto(`/?${params}`);
  await page.locator('#nm').fill('Mika');
  await page.locator('#go').click();

  for (let index = 0; index < ids.length; index++) {
    await expect(page.locator('.question')).toBeVisible();
    await page.locator('.tile').first().click();
    await page.locator('#next').click();
    await expect(page.locator('.challenge-ghost')).toBeVisible();
    await expect(page.locator('.challenge-ghost-cards article')).toHaveCount(2);
    await expect(page.locator('.challenge-fastest')).toContainText('hurtigst');
    await page.locator('#ghost-next').click();
  }

  await expect(page.locator('.cmp tr[data-replay-row]')).toHaveCount(10);
  await expect(page.locator('#challenge-replay-label')).toContainText('Spørgsmål 1 af 10');
  await expect(page.locator('#challenge-replay-label')).toContainText('Slutstilling', { timeout: 10_000 });
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#share-challenge-result').click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/^quizjagten-udfordring-\d{4}-\d{2}-\d{2}\.png$/);
});
