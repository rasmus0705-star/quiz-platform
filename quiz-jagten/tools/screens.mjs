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
  'tl-phone-place', 'tl-phone-place-13', 'tl-phone-place-selected', 'tl-phone-result', 'tl-tv-reveal-12', 'tl-tv-reveal-miss', 'quiz-tv-question', 'quiz-tv-reveal'
];
const viewports = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '390x844', width: 390, height: 844 }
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
  for (const name of selected) {
    const outputDir = path.join(appRoot, 'tools', 'screens', 'out', name);
    await mkdir(outputDir, { recursive: true });
    for (const viewport of viewports) {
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
      const response = await page.goto(`${origin}/?demo=${encodeURIComponent(name)}`, { waitUntil: 'domcontentloaded' });
      if (!response?.ok()) throw new Error(`${name}: app page returned ${response?.status() ?? 'no response'}`);
      await page.locator('[data-demo-ready="true"]').waitFor({ state: 'visible', timeout: 10_000 });
      if (name === 'tl-phone-place-selected') {
        await page.locator('[data-phone-ready="true"]').waitFor({ state: 'attached', timeout: 2_000 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      await page.evaluate(() => document.fonts.ready);
      const badNumericHeadings = await page.locator('.qj-demo :is(h1,h2,h3).has-number').evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).fontFamily.toLowerCase().includes('syne')).map(node => node.textContent.trim()));
      if (badNumericHeadings.length) throw new Error(`${name}: Syne used for numeric heading: ${badNumericHeadings.join(' / ')}`);
      if (['home', 'setup-tl', 'lobby-tv'].includes(name)) {
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const contrast = await page.evaluate(async () => window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } }));
        if (contrast.violations.length) throw new Error(`${name}: axe-core color contrast failures: ${contrast.violations.map(item => `${item.id} (${item.nodes.length})`).join(', ')}`);
      }
      if (name === 'home' && viewport.width === 390) {
        const layout = await page.locator('.dm-join-code-v2').evaluate(input => ({ top: input.getBoundingClientRect().top, bottom: input.getBoundingClientRect().bottom, viewport: innerHeight }));
        if (layout.top < 0 || layout.bottom > layout.viewport) throw new Error(`${name}: join code is not visible without scrolling (${JSON.stringify(layout)})`);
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
        const timerCount = await page.locator('.dm-tl-timer, .dm-tl-timebar').count();
        if (timerCount) throw new Error(`${name}: Timeline TV question must not show a timer`);
        if (!(await page.getByRole('button', { name: 'Vis svar nu' }).count())) throw new Error(`${name}: host advance control is missing`);
        const layout = await page.locator('.dm-track').evaluate(track => ({
          cards: track.querySelectorAll('.dm-event').length,
          width: track.getBoundingClientRect().width,
          cardWidth: track.querySelector('.dm-event')?.getBoundingClientRect().width,
          textSize: parseFloat(getComputedStyle(track.querySelector('.dm-event span')).fontSize)
        }));
        if (layout.cards !== 13) throw new Error(`${name}: expected 13 cards, got ${layout.cards}`);
        if (layout.width > 1776) throw new Error(`${name}: timeline is ${layout.width}px wide (maximum 1776px)`);
        if (layout.cardWidth < 112) throw new Error(`${name}: compact cards are only ${layout.cardWidth}px wide (minimum 112px)`);
        if (layout.textSize < 17) throw new Error(`${name}: compact card text is only ${layout.textSize}px`);
      }
      if (name.startsWith('tl-tv-reveal')) {
        await page.locator('[data-reveal-animation-done="true"]').waitFor({ state: 'attached', timeout: 2_500 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      if (name.startsWith('tl-tv-reveal') && viewport.width === 1920) {
        const layout = await page.evaluate(() => {
          const box = selector => { const rect = document.querySelector(selector)?.getBoundingClientRect(); return rect && { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }; };
          return { players: Number(document.querySelector('.dm-reveal-track')?.dataset.playerCount), cards: Number(document.querySelector('.dm-reveal-track')?.dataset.cardCount), event: box('.dm-reveal-event'), points: box('.dm-reveal-points'), axis: box('.dm-reveal-axis'), track: box('.dm-reveal-track'), next: box('.dm-reveal-next'), avatars: document.querySelectorAll('.dm-reveal-avatar').length };
        });
        const overlaps = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        if (name === 'tl-tv-reveal-12' && layout.players !== 12) throw new Error(`${name}: expected 12 players, got ${layout.players}`);
        if (!layout.event || !layout.points || !layout.axis || !layout.track || !layout.next || !layout.avatars) throw new Error(`${name}: missing reveal section (${JSON.stringify(layout)})`);
        for (const [left, right] of [['event','points'],['event','axis'],['points','axis'],['points','track'],['axis','track'],['track','next']]) if (overlaps(layout[left],layout[right])) throw new Error(`${name}: ${left} overlaps ${right} (${JSON.stringify(layout)})`);
        if (name === 'tl-tv-reveal-miss' && !await page.locator('.dm-no-hit').isVisible()) throw new Error(`${name}: missing kind no-correct-gap message`);
      }
      if (name.startsWith('lobby-tv') && viewport.width === 1920) {
        const players=await page.locator('.dm-lobby-players .dm-player').count();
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
