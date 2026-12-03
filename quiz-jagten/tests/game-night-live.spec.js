const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const timelineCards = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'timeline.json'), 'utf8'))
  .map(card => ({ ...card, status: 'live' }));

test('planned game night starts the next selected game in the same room', async ({ browser }) => {
  const hostContext = await browser.newContext({ serviceWorkers: 'block' });
  // The local transport shares presence through localStorage and broadcasts through
  // BroadcastChannel, so simulated devices must share one browser context.
  const playerContext = hostContext;
  const mockExternal = async route => {
    const url = route.request().url();
    if (url.endsWith('/timeline.json')) return route.fulfill({ json: timelineCards });
    if (url.includes('/rest/v1/rpc/log_answers')) return route.abort();
    return route.continue();
  };
  await hostContext.route('**/*', mockExternal);
  await playerContext.route('**/*', mockExternal);
  const host = await hostContext.newPage();
  const player = await playerContext.newPage();
  await host.addInitScript(() => localStorage.setItem('quizjagten-install-dismissed-until', String(Date.now() + 60 * 60 * 1000)));
  await player.addInitScript(() => localStorage.setItem('quizjagten-install-dismissed-until', String(Date.now() + 60 * 60 * 1000)));
  await host.goto('/?dev=1&transport=local');
  await host.locator('.home-primary[data-m="host"]').click();
  await host.locator('#n [data-v="5"]').click();
  await host.locator('#sek [data-v="10"]').click();
  await host.locator('#auto-next').uncheck();
  await host.locator('#game-night-enabled').check();
  await host.locator('#game-night-duration').selectOption('20');
  await expect(host.locator('#game-night-timeline')).toBeEnabled();
  await host.locator('#go').click();
  await expect(host.locator('#roomcode')).toBeVisible({ timeout: 20_000 });
  const code = await host.locator('#roomcode').innerText();

  await player.goto('/?dev=1&transport=local');
  await player.locator('#home-join-code').fill(code);
  await player.locator('#home-join-form button[type="submit"]').click();
  await player.locator('#nm').fill('Planlægger-test');
  await player.locator('#go').click();
  await expect(player.getByText('Du er med')).toBeVisible();
  await host.locator('#start').click();
  await expect(player.locator('.live-phone-question')).toBeVisible();
  const persistedPlan = await host.evaluate(() => window.QJHostState.recent()[0].setup.gameNight);
  expect(persistedPlan.durationMinutes).toBe(20);
  expect(persistedPlan.startedAt).toBeGreaterThan(0);
  await host.reload();
  await expect(host.locator('#resume-host')).toBeVisible();
  await host.locator('#resume-host').click();
  await expect(host.locator('.top')).toContainText('Spørgsmål 1 af 5');

  for (let round = 1; round <= 5; round++) {
    await expect(host.locator('.top')).toContainText(`Spørgsmål ${round} af 5`);
    await player.locator('.tile').first().click();
    await expect(host.locator('#next')).toBeVisible();
    await host.locator('#next').click();
  }

  await expect(host.locator('#podium-skip')).toBeVisible({ timeout: 20_000 });
  await host.locator('#podium-skip').click();
  await host.locator('#next-game').click();
  await expect(host.locator('.game-night-progress h1')).toContainText('Næste spil: Tidslinjen');
  await expect(host.locator('.game-night-progress .lead')).toContainText('1 spil gennemført');
  await host.locator('#planned-next-game').click();
  await expect(host.locator('#timeline-rules-start')).toBeVisible();
  await host.locator('#timeline-rules-start').click();
  await expect(player.locator('.timeline-phone')).toBeVisible();
  await expect(player.locator('.timeline-phone')).toContainText('Vælg et hul, og gæt derefter årstallet.');
  await expect(player.locator('#code')).toHaveCount(0);
  await hostContext.close();
});
