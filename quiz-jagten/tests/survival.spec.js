const { test, expect } = require('@playwright/test');

async function answerCorrectly(page, bank) {
  const text = await page.locator('.question').innerText();
  const question = bank.find(item => item.spoergsmaal === text);
  expect(question).toBeTruthy();
  await page.locator('.tile').filter({ hasText: question.korrekt }).first().click();
  await page.locator('#next').click();
}

async function answerIncorrectly(page, bank) {
  const text = await page.locator('.question').innerText();
  const question = bank.find(item => item.spoergsmaal === text);
  expect(question).toBeTruthy();
  const tiles = await page.locator('.tile').all();
  for (const tile of tiles) {
    if (!(await tile.innerText()).includes(question.korrekt)) { await tile.click(); break; }
  }
  await page.locator('#next').click();
}

test('survival shows the record marker and near-record warning, then game over', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('surv-best', '3'));
  const bank = await (await page.request.get('/questions.json')).json();
  await page.goto('/');
  await page.locator('.home-mode[data-m="surv"]').click();
  await expect(page.locator('.survival-record-line')).toBeVisible();
  await page.locator('#go').click();
  await answerCorrectly(page, bank);
  await expect(page.locator('body')).toHaveClass(/survival-near-record/);
  await answerIncorrectly(page, bank);
  await expect(page.locator('.survival-finish.game-over')).toBeVisible();
  await expect(page.locator('.new-record')).toHaveCount(0);
  await expect(page.locator('.survival-course-labels')).toContainText('Rekord 3');
});

test('survival celebrates a new record and can start again', async ({ page }) => {
  const bank = await (await page.request.get('/questions.json')).json();
  await page.goto('/');
  await page.locator('.home-mode[data-m="surv"]').click();
  await page.locator('#go').click();
  await answerCorrectly(page, bank);
  await answerIncorrectly(page, bank);
  await expect(page.locator('.survival-finish.new-record')).toBeVisible();
  await expect(page.locator('.survival-record-banner')).toContainText('Ny rekord');
  await expect(page.locator('.survival-confetti i')).toHaveCount(28);
  await page.locator('#again').click();
  await expect(page.locator('.survival-course-labels')).toContainText('Rekord 1');
});
