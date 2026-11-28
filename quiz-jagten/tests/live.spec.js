const { test, expect } = require('@playwright/test');

async function createHost(page, boardFrequency = 1, pairCode = null) {
  await page.addInitScript(() => localStorage.setItem('quizjagten-install-dismissed-until', String(Date.now() + 60 * 60 * 1000)));
  await page.goto(pairCode ? `/?styr=${pairCode}` : '/?debug=1');
  if (!pairCode) await page.locator('.mode[data-m="host"]').click();
  await page.locator('#n [data-v="5"]').click();
  await page.locator('#sek [data-v="10"]').click();
  await page.locator('#auto-next').uncheck();
  await page.locator('#board-frequency').selectOption(String(boardFrequency));
  await page.locator('#go').click();
  await expect(page.locator('#roomcode')).toBeVisible();
  return page.locator('#roomcode').innerText();
}

async function createPlayer(context, code, name) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem('quizjagten-install-dismissed-until', String(Date.now() + 60 * 60 * 1000));
    window.__wakeRequests=0;
    Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{window.__wakeRequests++;return window.__fakeWakeLock={released:false,addEventListener(){}};}}});
  });
  await page.goto('/');
  await page.locator('.mode[data-m="join"]').click();
  await page.locator('#code').fill(code);
  await page.locator('#nm').fill(name);
  await page.locator('#go').click();
  await expect(page.getByText('Du er med')).toBeVisible();
  return page;
}

async function answerRound(players) {
  await Promise.all(players.map(async page => {
    const answer = page.locator('.tile').first();
    if (await answer.count()) { await expect(answer).toBeVisible(); await answer.click(); }
  }));
}

async function readStandings(page) {
  return page.locator('.board li').evaluateAll(rows => rows.map(row => ({
    name: row.childNodes[0].textContent.trim(),
    score: Number(row.querySelector('.p').textContent.trim()),
  })));
}

test('live game reconnects host and player and keeps one shared scoreboard', async ({ browser }) => {
  const hostContext = await browser.newContext({ serviceWorkers: 'block' });
  const host = await hostContext.newPage();
  const tvContext = await browser.newContext({ serviceWorkers: 'block' });
  const tv = await tvContext.newPage();
  await host.setViewportSize({ width: 1920, height: 1080 });
  const rpcBlock = route => route.request().url().includes('/rest/v1/rpc/log_answers')
    ? route.abort()
    : route.continue();
  await hostContext.route('**/*', rpcBlock);

  await tv.goto('/tv.html?code=TVAB');
  await expect(tv.locator('#tv-code')).toHaveText('TVAB');
  await tv.locator('#tv-mode').click();
  await expect(tv.locator('#tv-mode')).toHaveText('TV-tilstand: til');
  await tv.locator('#tv-mode').click();
  await expect(tv.locator('#tv-mode')).toHaveText('TV-tilstand: fra');
  await tv.locator('#tv-sound').click();
  await expect(tv.locator('#tv-sound')).toHaveText('Lyd: til');
  const code = await createHost(host, 2, 'TVAB');
  await expect(tv.locator('#tv-lobby')).toBeVisible();
  await expect(tv.locator('#tv-player-count')).toContainText('0 af 0');
  const contexts = [];
  const players = [];
  for (let index = 1; index <= 6; index++) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', rpcBlock);
    contexts.push(context);
    players.push(await createPlayer(context, code, `Spiller ${index}`));
    await expect(tv.locator('#tv-player-bubbles [data-player-id]')).toHaveCount(index,{timeout:5000});
  }

  await expect(host.locator('.lobby-player')).toHaveCount(6);
  await expect(tv.locator('#tv-player-count')).toContainText('6 af 6');
  await expect(tv.locator('#tv-scoreboard')).toBeVisible();
  await expect(tv.frameLocator('#tv-scoreboard').locator('canvas')).toBeVisible();
  await host.locator('#start').click();
  await expect(tv.locator('#tv-intro')).toBeVisible();
  await expect(host.locator('.intro-count')).toContainText('Spørgsmål 1 af 5');
  await expect(host.locator('.intro-topic')).toBeVisible();
  await expect(host.locator('.top')).toContainText('Spørgsmål 1 af 5');
  await expect(tv.locator('#tv-state')).toContainText('Spørgsmål 1 af 5');
  await expect(tv.frameLocator('#tv-scoreboard').locator('canvas')).toBeVisible();
  await expect(players[5].locator('.live-phone-question .question')).toBeVisible();
  await expect.poll(()=>players[5].evaluate(()=>window.__wakeRequests)).toBe(1);
  await players[5].evaluate(()=>{window.__fakeWakeLock.released=true;document.dispatchEvent(new Event('visibilitychange'));});
  await expect.poll(()=>players[5].evaluate(()=>window.__wakeRequests)).toBe(2);
  expect(await players[5].locator('.tile.a0').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(229, 72, 77)');
  await players[5].locator('.tile').first().click();
  await expect(players[5].locator('.wait.answer-locked')).toBeVisible();
  const scoreboard = host.locator('#scoreboard-frame');
  await scoreboard.evaluate(frame => { window.__scoreboardFrame = frame; });
  for (const view of ['graphic', 'question', 'split']) {
    await host.keyboard.press('g');
    await expect(host.locator('.live-question-layout')).toHaveAttribute('data-view', view);
    expect(await scoreboard.evaluate(frame => frame === window.__scoreboardFrame)).toBe(true);
  }
  expect(await host.locator('.live-side-question').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(32);
  await host.waitForTimeout(3100);
  await expect.poll(() => host.locator('.live-host-toolbar').evaluate(el => getComputedStyle(el).opacity)).toBe('0');
  await expect.poll(() => host.locator('#now').evaluate(el => getComputedStyle(el).opacity)).toBe('0');
  await host.keyboard.press('f');
  await expect.poll(() => host.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await host.keyboard.press('f');
  await expect.poll(() => host.evaluate(() => !document.fullscreenElement)).toBe(true);
  const timeBeforePause = await host.locator('#t').innerText();
  await host.keyboard.press('p');
  await expect(players[0].getByText('Quizzen er sat på pause')).toBeVisible();
  await host.waitForTimeout(1100);
  expect(await host.locator('#t').innerText()).toBe(timeBeforePause);
  await host.keyboard.press('p');
  await expect(players[0].locator('.tile').first()).toBeVisible();

  for (let round = 1; round <= 5; round++) {
    await expect(host.locator('.top')).toContainText(`Spørgsmål ${round} af 5`);

    if (round === 1) {
      await players[0].reload();
      await expect(players[0].locator('.tile').first()).toBeVisible();
    }

    if (round === 2) {
      await host.reload();
      await expect(host.locator('#resume-host')).toBeVisible();
      await host.locator('#resume-host').click();
      await expect(host.locator('.top')).toContainText('Spørgsmål 2 af 5');
      for (const page of players) await expect(page.locator('.tile').first()).toBeVisible();
    }

    await answerRound(players);
    if(round===1)await expect(players[0].locator('.live-phone-reveal')).toBeVisible();
    await expect(host.locator('#next')).toBeVisible();
    const standingsExpected = round % 2 === 0 || round === 5;
    await expect(host.locator('.live-reveal-layout')).toHaveAttribute('data-board-show', String(standingsExpected));
    if (round === 1) await expect(host.locator('#scoreboard-frame-slot')).toBeHidden();
    if (round === 2) await expect(host.locator('#scoreboard-frame-slot')).toBeVisible();
    await host.locator('#next').click();
  }

  await expect(host.locator('.board li')).toHaveCount(6);
  await expect(tv.locator('#tv-podium')).toBeVisible();
  await expect(tv.locator('#tv-podium-place')).toContainText('3.');
  await expect(host.locator('.podium-place')).toContainText('3.');
  await expect(host.locator('.podium-place')).toContainText('2.', { timeout: 4_000 });
  await expect(host.locator('.podium-place')).toContainText('1.', { timeout: 4_000 });
  await expect(host.locator('#final-standings')).toBeVisible({ timeout: 4_000 });
  await expect(tv.locator('#tv-state')).toContainText('Endelig stilling');
  const hostStandings = await readStandings(host);
  for (const page of players) {
    await expect(page.locator('.board li')).toHaveCount(6);
    expect(await readStandings(page)).toEqual(hostStandings);
  }

  await Promise.all([hostContext.close(), tvContext.close(), ...contexts.map(context => context.close())]);
});
