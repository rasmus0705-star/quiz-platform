const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

function sourcedTimelineFixture() {
  const lines = fs.readFileSync(path.join(__dirname, '../tidslinje-kort-kilder.csv'), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const fields = lines[0].split(';');
  return lines.slice(1).map((line, index) => {
    const record = Object.fromEntries(line.split(';').map((value, column) => [fields[column], value]));
    return {
      id: `timeline-test-${index + 1}`, event: record.event, event_en: record.event,
      year: Number(record.year), month: record.month ? Number(record.month) : null,
      day: record.day ? Number(record.day) : null, category: record.category,
      region: record.region, difficulty: Number(record.difficulty),
      is_anchor: record.is_anchor === 'true', explanation: record.explanation,
      source_url: record.source_url, status: 'live',
    };
  });
}

test('timeline has a home menu entry and can open a room while cards await review', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const host = await context.newPage();
  await host.route('**/timeline.json', route => route.fulfill({ json: sourcedTimelineFixture().map(card => ({ ...card, status: 'review' })) }));
  await host.addInitScript(() => localStorage.setItem('quizjagten-install-dismissed-until', String(Date.now() + 60 * 60 * 1000)));
  await host.goto('/?debug=1');
  await expect(host.locator('.mode[data-m="timeline"]')).toBeVisible();
  await host.locator('.mode[data-m="timeline"]').click();
  await expect(host.locator('#live-game-type')).toHaveValue('timeline');
  await expect(host.locator('#go')).toBeEnabled();
  await expect(host.locator('#timeline-readiness')).toContainText('Der er 0 live-kort');
  await host.locator('#go').click();
  await expect(host.locator('#roomcode')).toBeVisible({ timeout: 20_000 });
  await expect(host.locator('.timeline-readiness-warning')).toBeVisible();
  await expect(host.locator('#start')).toBeDisabled();
  await context.close();
});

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

async function createPlayer(context, code, name, language = 'da') {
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
  if (language === 'en') await page.locator('#player-language').selectOption('en');
  await page.locator('#go').click();
  await expect(page.getByText(language === 'en' ? 'You’re in' : 'Du er med')).toBeVisible();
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
  const rpcBlock = route => route.request().url().endsWith('/timeline.json')
    ? route.fulfill({ json: sourcedTimelineFixture() })
    : route.request().url().includes('/rest/v1/rpc/log_answers') ? route.abort() : route.continue();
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

  await host.locator('#evening-summary-open').click();
  await expect(host.locator('.evening-summary')).toBeVisible();
  await expect(host.locator('#evening-games')).toContainText('1 spil gennemført');
  await expect(host.locator('#evening-totals li')).toHaveCount(6);
  await expect(tv.locator('#tv-next-game')).toContainText('Aftensoversigt');
  await expect(players[0].locator('.evening-phone-summary')).toBeVisible();
  await expect(players[0].locator('.evening-phone-summary .board li')).toHaveCount(6);
  await players[0].evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files }) => { window.__sharedImage = { name: files[0].name, type: files[0].type, size: files[0].size }; } });
  });
  await players[0].locator('#share-evening-phone').click();
  const sharedImage = await players[0].evaluate(() => window.__sharedImage);
  expect(sharedImage.type).toBe('image/png');
  expect(sharedImage.size).toBeGreaterThan(10_000);
  await host.evaluate(() => Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false }));
  const downloadPromise = host.waitForEvent('download');
  await host.locator('#share-evening').click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/^quizjagten-\d{4}-\d{2}-\d{2}\.png$/);
  await host.locator('#summary-next-game').click();
  await expect(host.locator('#next-game-timeline')).toBeEnabled();
  await expect(tv.locator('#tv-next-game')).toBeVisible();
  await expect(players[0].locator('.wait')).toContainText('Værten vælger næste spil');
  await host.locator('#next-game-timeline').click();
  await expect(host.locator('#timeline-rules-start')).toBeVisible();
  await expect(tv.locator('#tv-timeline-rules')).toBeVisible();
  await host.locator('#timeline-rules-start').click();
  await expect(players[0].locator('.timeline-phone')).toBeVisible();
  await expect(players[0]).toHaveURL(/rum=TVAB/);
  for (const page of players) {
    await expect(page.locator('.timeline-phone')).toBeVisible();
    await page.locator('.timeline-gap').last().click();
    await page.locator('#timeline-submit').click();
  }
  await expect(host.locator('#timeline-next')).toBeVisible({ timeout: 10_000 });

  await Promise.all([hostContext.close(), tvContext.close(), ...contexts.map(context => context.close())]);
});

test('timeline live game completes ten rounds with six test players', async ({ browser }) => {
  test.setTimeout(120_000);
  const hostContext = await browser.newContext({ serviceWorkers: 'block' });
  const host = await hostContext.newPage();
  await hostContext.route('**/timeline.json', route => {
    return route.fulfill({ json: sourcedTimelineFixture() });
  });
  await host.addInitScript(() => localStorage.setItem('quizjagten-install-dismissed-until', String(Date.now() + 60 * 60 * 1000)));
  await host.goto('/?debug=1');
  await host.locator('.mode[data-m="host"]').click();
  await host.locator('#live-game-type').selectOption('timeline');
  await expect(host.locator('#go')).toBeEnabled();
  await host.locator('#go').click();
  await expect(host.locator('#roomcode')).toBeVisible({ timeout: 20_000 });
  const tvContext = await browser.newContext({ serviceWorkers: 'block' });
  const tv = await tvContext.newPage();
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.goto(`/tv.html?code=${await host.locator('#roomcode').innerText()}`);
  await expect(tv.locator('#tv-lobby')).toBeVisible();
  const phoneContext = await browser.newContext({ serviceWorkers: 'block' });
  const phone = await createPlayer(phoneContext, await host.locator('#roomcode').innerText(), 'Phone EN', 'en');
  await phone.setViewportSize({ width: 390, height: 844 });
  await expect(host.locator('.lobby-player')).toHaveCount(1);
  await host.locator('.debug-test-players summary').click();
  await host.locator('#add-test-players').click();
  await host.locator('[data-remove-player]').nth(1).click();
  await host.locator('[data-remove-player]').nth(1).click();
  await host.locator('[data-remove-player]').nth(1).click();
  await expect(host.locator('.lobby-player')).toHaveCount(6);
  await host.locator('#start').click();
  await expect(tv.locator('#tv-timeline-rules')).toBeVisible();
  await expect(tv.locator('#tv-timeline-rules')).toContainText('Intet svar: 0 point');
  await host.locator('#timeline-rules-start').click();
  const played = new Set();
  const fixture = sourcedTimelineFixture();
  for (let round = 1; round <= 10; round++) {
    await expect(host.locator('.timeline-live-host h1')).toBeVisible();
    const event = await host.locator('.timeline-live-host h1').innerText();
    const revealed = fixture.find(card => card.event === event);
    expect(played.has(event)).toBe(false);
    played.add(event);
    await expect(tv.locator('#tv-timeline')).toBeVisible();
    await expect(tv.locator('#tv-timeline-event')).toHaveText(event);
    await expect(phone.locator('.timeline-phone')).toBeVisible();
    await expect(phone.locator('.timeline-phone')).toContainText('When did this happen?');
    await expect(phone.locator('.timeline-gap')).toHaveCount(round + 3);
    expect(await phone.locator('.timeline-gap').first().evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await phone.locator('#timeline-submit').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    const lastVisibleYear = Number(await phone.locator('.timeline-phone-card b').last().innerText());
    if (round === 1) {
      const years = (await phone.locator('.timeline-phone-card b').allInnerTexts()).map(Number);
      const firstLater = years.findIndex(year => revealed.year <= year);
      await phone.locator('.timeline-gap').nth(firstLater < 0 ? years.length : firstLater).click();
      await phone.locator('#timeline-year').evaluate((el, year) => { el.value = String(year); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, revealed.year);
    } else {
      await phone.locator('.timeline-gap').last().click();
      await expect(phone.locator('.timeline-gap').last()).toHaveText('Your card here');
      await expect(phone.locator('.timeline-gap').last()).toHaveAttribute('aria-pressed', 'true');
      await expect(phone.locator('#timeline-year')).toHaveAttribute('min', String(lastVisibleYear));
      await phone.locator('.timeline-gap').first().click();
    }
    await phone.locator('#timeline-submit').click();
    await expect(host.locator('#timeline-next')).toBeVisible({ timeout: 10_000 });
    await expect(tv.locator('.tv-timeline-vote')).toHaveCount(6, { timeout: 10_000 });
    await expect.poll(async () => (await tv.locator('#tv-timeline-year').innerText()).replace(/\D/g, '')).toBe(String(revealed.year));
    await expect(tv.locator('.tv-timeline-card')).toHaveCount(round + 3, { timeout: 10_000 });
    await expect(tv.locator('.tv-timeline-card.is-new')).toContainText(String(revealed.year));
    if (round < 10) await host.locator('#timeline-next').click();
  }
  await host.locator('#timeline-next').click();
  expect(played.size).toBe(10);
  await expect(host.locator('.title')).toContainText('Tidslinjen er færdig');
  await expect(host.locator('.board li')).toHaveCount(6);
  await expect(tv.locator('#tv-timeline-final')).toBeVisible();
  await expect(tv.locator('#tv-timeline-final')).toContainText('års afvigelse');
  await host.locator('#timeline-evening-summary').click();
  await expect(host.locator('.evening-summary')).toBeVisible();
  await expect(host.locator('#evening-games')).toContainText('1 spil gennemført');
  await expect(host.locator('#evening-exact')).toContainText('Phone EN');
  await expect(tv.locator('#tv-next-game')).toContainText('Aftensoversigt');
  await expect(phone.locator('.evening-phone-summary')).toBeVisible();
  await Promise.all([hostContext.close(), phoneContext.close(), tvContext.close()]);
});
