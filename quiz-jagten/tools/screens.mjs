#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(appRoot, 'tests', 'package.json'));
let chromium;
try { ({ chromium } = require('@playwright/test')); }
catch {
  console.error('Playwright is missing. Run `npm ci` in quiz-jagten/tests and install Chromium once with `npx playwright install chromium`.');
  process.exit(1);
}

const demos = [
  'home', 'setup-tl', 'lobby-tv', 'lobby-tv-12', 'lobby-tv-empty', 'rules-tl', 'tl-tv-question', 'tl-tv-question-13', 'tl-tv-reveal',
  'tl-phone-place', 'tl-phone-place-13', 'tl-phone-place-selected', 'tl-phone-result', 'tl-tv-reveal-12', 'tl-tv-reveal-miss', 'quiz-tv-intro', 'quiz-tv-question', 'quiz-tv-reveal'
];
const tvDemos = new Set(['lobby-tv', 'lobby-tv-12', 'lobby-tv-empty', 'rules-tl', 'tl-tv-question', 'tl-tv-question-13', 'tl-tv-reveal', 'tl-tv-reveal-12', 'tl-tv-reveal-miss', 'quiz-tv-intro', 'quiz-tv-question', 'quiz-tv-reveal']);
const viewports = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '390x844', width: 390, height: 844 }
];
const homeViewports = [
  viewports[0],
  { name: '1440x900', width: 1440, height: 900 },
  { name: '768x1024', width: 768, height: 1024 },
  viewports[1]
];
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(appRoot, relative);
    if (file !== appRoot && !file.startsWith(`${appRoot}${path.sep}`)) {
      response.writeHead(403).end('Forbidden'); return;
    }
    const content = await readFile(file);
    response.writeHead(200, { 'content-type': mimeTypes[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(content);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

const port = await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => resolve(server.address().port));
});
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const origin = `http://127.0.0.1:${port}`;
  const requested = process.argv[2] || 'all';
  const selected = requested === 'all' ? demos : [requested];
  const unknown = selected.filter(name => !demos.includes(name));
  if (unknown.length) throw new Error(`Unknown demo ${unknown.join(', ')}. Choose “all” or: ${demos.join(', ')}.`);
  let count = 0;
  const screenshotRun = process.env.QJ_SCREEN_RUN?.trim().replace(/[^a-z0-9_-]/gi, '') || '';
  for (const name of selected) {
    const outputDir = path.join(appRoot, 'tools', 'screens', 'out', ...(screenshotRun ? [screenshotRun] : []), name);
    await mkdir(outputDir, { recursive: true });
    for (const viewport of name === 'home' ? homeViewports : viewports) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, serviceWorkers: 'block' });
      const externalRequests = [];
      const pageErrors = [];
      await context.route('**/*', route => {
        const requestUrl = route.request().url();
        if (new URL(requestUrl).origin !== origin) {
          if (/supabase/i.test(requestUrl)) externalRequests.push(requestUrl);
          return route.abort();
        }
        return route.continue();
      });
      const page = await context.newPage();
      page.on('pageerror', error => pageErrors.push(error.message));
      const demoUrl = name === 'home'
        ? origin
        : tvDemos.has(name)
        ? `${origin}/tv.html?demo=${encodeURIComponent(name)}&dev=1`
        : `${origin}/?demo=${encodeURIComponent(name)}`;
      const response = await page.goto(demoUrl, { waitUntil: 'domcontentloaded' });
      if (!response?.ok()) throw new Error(`${name}: app page returned ${response?.status() ?? 'no response'}`);
      if (tvDemos.has(name)) await page.locator('html[data-fixture-ready="true"]').waitFor({ state: 'attached', timeout: 10_000 });
      else if (name === 'home') await page.locator('#app .home-shell').waitFor({ state: 'visible', timeout: 10_000 });
      else await page.locator('[data-demo-ready="true"]').waitFor({ state: 'visible', timeout: 10_000 });
      if (name.startsWith('quiz-tv-')) await page.waitForTimeout(name === 'quiz-tv-reveal' ? 3500 : 800);
      if (name === 'quiz-tv-intro') {
        const countdown = page.locator('#tv-intro-countdown');
        if (await countdown.innerText() !== '3' || parseFloat(await countdown.evaluate(element => getComputedStyle(element).fontSize)) < 100) throw new Error('quiz-tv-intro: countdown is missing or too small');
      }
      if (name === 'tl-phone-place-selected') {
        await page.locator('[data-phone-ready="true"]').waitFor({ state: 'attached', timeout: 2_000 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      await page.evaluate(() => document.fonts.ready);
      const visibleText = await page.locator('body').innerText();
      if (/[\u00c3\u00c2][\u0080-\u00bf]/u.test(visibleText)) throw new Error(`${name}: visible text contains mojibake (check æ/ø/å encoding)`);
      const headingScope = name === 'home' ? 'h1,h2,h3' : '.qj-demo :is(h1,h2,h3).has-number';
      const badNumericHeadings = await page.locator(headingScope).evaluateAll(nodes => nodes.filter(node => /\d/.test(node.textContent) && getComputedStyle(node).fontFamily.toLowerCase().includes('syne')).map(node => node.textContent.trim()));
      if (badNumericHeadings.length) throw new Error(`${name}: Syne used for numeric heading: ${badNumericHeadings.join(' / ')}`);
      if (['home', 'setup-tl', 'lobby-tv'].includes(name)) {
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const contrast = await page.evaluate(async () => window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } }));
        if (contrast.violations.length) throw new Error(`${name}: axe-core color contrast failures: ${contrast.violations.map(item => `${item.id} (${item.nodes.length})`).join(', ')}`);
      }
      if (name === 'home' && viewport.width === 390) {
        const layout = await page.locator('#home-join-code').evaluate(input => ({ top: input.getBoundingClientRect().top, bottom: input.getBoundingClientRect().bottom, viewport: innerHeight }));
        if (layout.top < 0 || layout.bottom > layout.viewport) throw new Error(`${name}: join code is not visible without scrolling (${JSON.stringify(layout)})`);
      }
      if (name === 'home') {
        const layout = await page.evaluate(() => {
          const box = selector => { const rect = document.querySelector(selector)?.getBoundingClientRect(); return rect && { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }; };
          return { viewport: innerWidth, scroll: document.documentElement.scrollWidth, art: box('.home-art-timeline'), feature: box('.home-feature-timeline'), hero: box('.home-v2-pitch'), join: box('.home-join') };
        });
        if (layout.scroll > layout.viewport + 1) throw new Error(`${name}: horizontal overflow at ${viewport.name} (${JSON.stringify(layout)})`);
        if (layout.art && layout.feature && (layout.art.left < layout.feature.left || layout.art.right > layout.feature.right || layout.art.top < layout.feature.top || layout.art.bottom > layout.feature.bottom)) throw new Error(`${name}: Timeline illustration escaped its card at ${viewport.name} (${JSON.stringify(layout)})`);
      }
      if (name.startsWith('tl-phone-place')) {
        if (name === 'tl-phone-place') {
          const timed = await page.locator('.dm-phone-timer, .dm-timebar').count();
          if (timed) throw new Error(`${name}: Timeline answer screen must not show a timer`);
        }
        const layout = await page.evaluate(() => ({
          nestedScroll: ['auto', 'scroll'].includes(getComputedStyle(document.querySelector('.dm-phone-track')).overflowY),
          cards: document.querySelectorAll('.dm-phone-card').length,
          panelHeight: document.querySelector('.dm-year-picker')?.getBoundingClientRect().height || 0,
          viewportHeight: innerHeight,
          chosenBottom: document.querySelector('.dm-phone-gap[aria-pressed="true"]')?.getBoundingClientRect().bottom ?? null,
          panelTop: document.querySelector('.dm-year-picker')?.getBoundingClientRect().top ?? innerHeight
          ,rootScrollTop: document.querySelector('.qj-demo').scrollTop, rootScrollHeight: document.querySelector('.qj-demo').scrollHeight, rootClientHeight: document.querySelector('.qj-demo').clientHeight
        }));
        if (layout.nestedScroll) throw new Error(`${name}: timeline cards use a nested scroll area`);
        if (name === 'tl-phone-place-13' && layout.cards !== 13) throw new Error(`${name}: expected 13 timeline cards, got ${layout.cards}`);
        if (name === 'tl-phone-place-selected' && viewport.width === 390 && (layout.panelHeight > layout.viewportHeight * .4 || layout.chosenBottom > layout.panelTop)) throw new Error(`${name}: selected gap/picker check failed (${JSON.stringify(layout)})`);
        if (name === 'tl-phone-place-selected' && !await page.locator('.dm-placement-status').textContent()) throw new Error(`${name}: selected placement is not summarized in the year picker`);
      }
      if (name === 'tl-phone-result' && !await page.locator('.dm-result-placement').count()) throw new Error(`${name}: result must explain the chosen and correct shared-timeline placements`);
      if (name === 'tl-tv-question-13' && viewport.width === 1920) {
        const timerText = await page.locator('#tv-timeline-timer').textContent();
        if (timerText?.trim()) throw new Error(`${name}: Timeline TV question must not show a timer`);
        if (!(await page.getByRole('button', { name: 'Vis svar nu' }).count())) throw new Error(`${name}: host advance control is missing`);
        const layout = await page.locator('#tv-timeline-track').evaluate(track => ({
          cards: track.querySelectorAll('.tv-timeline-card').length,
          width: track.getBoundingClientRect().width,
          cardWidth: track.querySelector('.tv-timeline-card')?.getBoundingClientRect().width,
          textSize: parseFloat(getComputedStyle(track.querySelector('.tv-timeline-card span')).fontSize)
        }));
        if (layout.cards !== 13) throw new Error(`${name}: expected 13 cards, got ${layout.cards}`);
        if (layout.width > 1776) throw new Error(`${name}: timeline is ${layout.width}px wide (maximum 1776px)`);
        if (layout.cardWidth < 112) throw new Error(`${name}: compact cards are only ${layout.cardWidth}px wide (minimum 112px)`);
        if (layout.textSize < 17) throw new Error(`${name}: compact card text is only ${layout.textSize}px`);
      }
      if (name.startsWith('tl-tv-reveal')) {
        await page.locator('#tv-timeline[data-animation-done="true"]').waitFor({ state: 'attached', timeout: 5_000 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      if (name.startsWith('tl-tv-reveal') && viewport.width === 1920) {
        const layout = await page.evaluate(() => {
          const box = selector => { const rect = document.querySelector(selector)?.getBoundingClientRect(); return rect && { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }; };
          return { players: document.querySelectorAll('.tv-timeline-player').length, cards: document.querySelectorAll('#tv-timeline-track .tv-timeline-card').length, event: box('.tv-timeline-new'), points: box('.tv-timeline-points:not([hidden])'), axis: box('.tv-timeline-minimap'), track: box('.tv-timeline-track'), next: box('.tv-timeline-next:not([hidden])'), avatars: document.querySelectorAll('.tv-timeline-vote').length };
        });
        const overlaps = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        if (name === 'tl-tv-reveal-12' && layout.players !== 12) throw new Error(`${name}: expected 12 players, got ${layout.players}`);
        if (!layout.event || !layout.points || !layout.axis || !layout.track || !layout.next || !layout.avatars) throw new Error(`${name}: missing reveal section (${JSON.stringify(layout)})`);
        for (const [left, right] of [['event','points'],['event','axis'],['points','axis'],['points','track'],['axis','track'],['track','next']]) if (overlaps(layout[left],layout[right])) throw new Error(`${name}: ${left} overlaps ${right} (${JSON.stringify(layout)})`);
        if (name === 'tl-tv-reveal-miss' && !await page.locator('#tv-timeline-no-hit').isVisible()) throw new Error(`${name}: missing kind no-correct-gap message`);
      }
      if (name.startsWith('lobby-tv') && viewport.width === 1920) {
        const players=await page.locator('#tv-player-bubbles .tv-player-bubble').count();
        if(name==='lobby-tv-12'&&players!==12)throw new Error(`${name}: expected 12 players, got ${players}`);
        if(name==='lobby-tv-empty'&&players!==0)throw new Error(`${name}: expected empty lobby, got ${players} players`);
      }
      if (name === 'tl-phone-result') {
        const result = await page.evaluate(() => ({
          verdict: document.querySelector('.dm-result-verdict')?.textContent.trim(),
          pointLines: document.querySelectorAll('.dm-result-points p').length,
          topThree: document.querySelectorAll('.dm-phone-result .dm-player').length,
          place: document.querySelector('.dm-rank')?.textContent.trim()
        }));
        if (!result.verdict || result.pointLines !== 3 || result.topThree !== 3 || !result.place) throw new Error(`${name}: incomplete result screen (${JSON.stringify(result)})`);
      }
      const target = path.join(outputDir, `${name}-${viewport.name}.png`);
      await page.screenshot({ path: target, animations: 'disabled' });
      if (externalRequests.length) throw new Error(`${name}: demo attempted to contact Supabase: ${externalRequests.join(', ')}`);
      if (pageErrors.length) throw new Error(`${name}: browser error: ${pageErrors.join('; ')}`);
      await context.close();
      count++;
      console.log(path.relative(appRoot, target).replaceAll(path.sep, '/'));
    }
  }
  if (requested === 'all' && count < 14) throw new Error(`Expected at least 14 screenshots; wrote ${count}.`);
  console.log(`Saved ${count} screenshot${count === 1 ? '' : 's'} for ${selected.length} demo${selected.length === 1 ? '' : 's'}.`);
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
