const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('all timeline draft cards import from the Excel CSV and export in the runtime schema', async ({ page }) => {
  await page.goto('/editor.html');
  await page.locator('[data-kind="timeline"]').click();
  await page.locator('#csv-file').setInputFiles('../docs/quizjagten/data/tidslinje-kort-udkast.csv');
  await expect(page.locator('#csv-summary')).toContainText('0 med fejl');
  await expect(page.locator('#csv-preview-rows tr')).toHaveCount(37);
  await page.locator('#apply-csv').click();
  await expect(page.locator('#item-count')).toHaveText('37 af 37');

  await page.locator('.export-menu summary').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-export="timeline"]').click();
  const download = await downloadPromise;
  const output = path.join(os.tmpdir(), 'quizjagten-timeline-import.json');
  await download.saveAs(output);
  const timeline = JSON.parse(fs.readFileSync(output, 'utf8'));
  expect(timeline).toHaveLength(37);
  expect(timeline.filter(card => card.is_anchor)).toHaveLength(3);
  expect(timeline.every(card => card.status === 'draft' && card.source_url === '')).toBe(true);
  expect(timeline[0]).toMatchObject({ id: 'tl-0001', event: 'Rundetårn står færdigt', year: 1642, month: null, day: null, region: 'dk', difficulty: 2, is_anchor: false, status: 'draft' });
  expect(timeline.every(card => typeof card.explanation === 'string' && card.explanation.length > 0)).toBe(true);
});
