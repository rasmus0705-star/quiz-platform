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
  'home', 'setup-tl', 'lobby-tv', 'rules-tl', 'tl-tv-question', 'tl-tv-reveal',
  'tl-phone-place', 'tl-phone-result', 'quiz-tv-question', 'quiz-tv-reveal'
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
      await page.evaluate(() => document.fonts.ready);
      const badNumericHeadings = await page.locator('.qj-demo :is(h1,h2,h3).has-number').evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).fontFamily.toLowerCase().includes('syne')).map(node => node.textContent.trim()));
      if (badNumericHeadings.length) throw new Error(`${name}: Syne used for numeric heading: ${badNumericHeadings.join(' / ')}`);
      if (['home', 'setup-tl', 'lobby-tv'].includes(name)) {
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const contrast = await page.evaluate(async () => window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } }));
        if (contrast.violations.length) throw new Error(`${name}: axe-core color contrast failures: ${contrast.violations.map(item => `${item.id} (${item.nodes.length})`).join(', ')}`);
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
