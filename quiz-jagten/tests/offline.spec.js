const { test, expect } = require('@playwright/test');

test('Dagens quiz and training load from the installed cache without a network', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'allow' });
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.evaluate(() => showServiceWorkerUpdateNotice());
  await expect(page.locator('#sw-update-notice')).toContainText('Ny version – genindlæs');
  await context.setOffline(true);
  await page.reload();

  await expect(page.locator('.home-shell')).toBeVisible();
  await page.locator('.home-daily-card [data-m="dag"]').click();
  await expect(page.locator('.question')).toBeVisible();
  await page.locator('[data-home]').click();
  await page.locator('.home-mode[data-m="traen"]').click();
  await page.locator('#go').click();
  await expect(page.locator('.question')).toBeVisible();

  await context.setOffline(false);
  await context.close();
});
