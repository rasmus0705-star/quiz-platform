const { test, expect } = require('@playwright/test');

test('editor filters by difficulty and keeps edits locally after reload', async ({ page }) => {
  await page.goto('/editor.html');
  await expect(page.locator('#draft-state')).toHaveText('Ingen lokale ændringer');
  await expect(page.locator('#item-count')).toContainText('1702 af 1702');
  await page.locator('#filter-category').selectOption('historie');
  await page.locator('#filter-difficulty').selectOption('1');
  const visibleCount = await page.locator('#item-list [data-id]').count();
  expect(visibleCount).toBeGreaterThan(0);
  await expect(page.locator('#item-list [data-id]').first()).toContainText('Niveau 1');

  await page.locator('#new-item').click();
  await page.locator('#question-da').fill('Editor test: Hvilket år startede denne begivenhed?');
  await page.locator('#question-en').fill('Editor test: In which year did this event begin?');
  await page.locator('#correct-da').fill('2020');
  await page.locator('#correct-en').fill('2020');
  await page.locator('#wrong-da-0').fill('2018');
  await page.locator('#wrong-da-1').fill('2019');
  await page.locator('#wrong-da-2').fill('2021');
  await page.locator('#wrong-en-0').fill('2018');
  await page.locator('#wrong-en-1').fill('2019');
  await page.locator('#wrong-en-2').fill('2021');
  await page.locator('#explanation-da').fill('Dansk testforklaring.');
  await page.locator('#explanation-en').fill('English test explanation.');
  await page.locator('#source').fill('https://example.org/editor-test');
  await page.locator('#status').selectOption('live');
  await page.locator('#save-item').click();
  await expect(page.locator('#toast')).toContainText('gemt lokalt');
  const newId = await page.locator('#form-panel p').innerText();
  expect(newId).toContain('Dansk og engelsk version');
  await page.reload();
  await expect(page.locator('#editor-notice')).toContainText('Du arbejder videre');
  await expect(page.locator('#item-count')).toContainText('1703 af 1703');

  const downloads = [];
  page.on('download', download => downloads.push(download));
  await page.locator('.export-menu summary').click();
  await page.locator('[data-export="all"]').click();
  await expect.poll(() => downloads.length).toBe(3);
  expect(downloads.map(download => download.suggestedFilename()).sort()).toEqual(['questions.en.json', 'questions.json', 'timeline.json']);
  const fs = require('node:fs');
  const da = JSON.parse(fs.readFileSync(await downloads.find(download => download.suggestedFilename() === 'questions.json').path(), 'utf8'));
  const en = JSON.parse(fs.readFileSync(await downloads.find(download => download.suggestedFilename() === 'questions.en.json').path(), 'utf8'));
  expect(da.map(item => item.id)).toEqual(en.map(item => item.id));
  const created = da.find(item => item.spoergsmaal.startsWith('Editor test:'));
  const translated = en.find(item => item.id === created.id);
  expect(created.status).toBe('live');
  expect(created.forkerte).toHaveLength(3);
  expect(translated.spoergsmaal).toContain('In which year');
});

test('editor creates and exports timeline drafts when the timeline has no cards yet', async ({ page }) => {
  await page.route('**/timeline.json', route => route.fulfill({ json: [] }));
  await page.goto('/editor.html');
  await page.locator('[data-kind="timeline"]').click();
  await expect(page.locator('#item-count')).toContainText('0 af 0');
  await page.locator('#new-item').click();
  await page.locator('#event').fill('Testbegivenheden finder sted');
  await page.locator('#category').fill('Historie');
  await page.locator('#explanation').fill('Udkast uden kilde.');
  await page.locator('#save-item').click();
  await expect(page.locator('#toast')).toContainText('gemt lokalt');
  await page.locator('.export-menu summary').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-export="timeline"]').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('timeline.json');
  const timeline = JSON.parse(require('node:fs').readFileSync(await download.path(), 'utf8'));
  expect(timeline.at(-1)).toMatchObject({ event: 'Testbegivenheden finder sted', status: 'draft', source_url: '' });
});

test('CSV parser supports UTF-8 BOM, commas, quotes and embedded newlines', async ({ page }) => {
  await page.goto('/editor.html');
  const result = await page.evaluate(() => window.QJCSV.parse('\uFEFFtype,text,correct,category,difficulty,explanation,status\r\nmc,"A question, with a comma","Answer","Historie",1,"Line one\nLine two",draft'));
  expect(result.delimiter).toBe(',');
  expect(result.rows[0].values.text).toBe('A question, with a comma');
  expect(result.rows[0].values.explanation).toBe('Line one\nLine two');
});

test('provided Excel templates preview and import without row errors', async ({ page }) => {
  await page.goto('/editor.html');
  await page.locator('#csv-file').setInputFiles('../docs/quizjagten/data/spoergsmaal-skabelon.csv');
  await expect(page.locator('#csv-summary')).toContainText('0 med fejl');
  await expect(page.locator('#csv-preview-rows tr')).toHaveCount(3);
  await page.locator('#apply-csv').click();
  await expect(page.locator('#toast')).toContainText('3 gyldige CSV-rækker');
  await expect(page.locator('#item-count')).toContainText('1705 af 1705');

  await page.locator('[data-kind="timeline"]').click();
  await page.locator('#csv-file').setInputFiles('../docs/quizjagten/data/tidslinje-kort-udkast.csv');
  await expect(page.locator('#csv-summary')).toContainText('0 med fejl');
  await page.locator('#apply-csv').click();
  await expect(page.locator('#toast')).toContainText('37 gyldige CSV-rækker');
  await expect(page.locator('#item-count')).toContainText('37 af 37');
  const timelineDownloadPromise = page.waitForEvent('download');
  await page.locator('#export-csv').click();
  const timelineDownload = await timelineDownloadPromise;
  const timelineCsv = require('node:fs').readFileSync(await timelineDownload.path(), 'utf8');
  const timelineParsed = await page.evaluate(text => window.QJCSV.parse(text), timelineCsv);
  expect(timelineParsed.headers).toContain('source_url');
  expect(timelineParsed.rows).toHaveLength(37);

  await page.locator('[data-kind="questions"]').click();
  const questionDownloadPromise = page.waitForEvent('download');
  await page.locator('#export-csv').click();
  const questionDownload = await questionDownloadPromise;
  const questionParsed = await page.evaluate(text => window.QJCSV.parse(text), require('node:fs').readFileSync(await questionDownload.path(), 'utf8'));
  expect(questionParsed.headers).toContain('text_en');
  expect(questionParsed.rows.length).toBeGreaterThan(1702);
});

test('CSV preview skips invalid rows and reports their line numbers', async ({ page }) => {
  await page.goto('/editor.html');
  await page.locator('#csv-file').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from('type;text;option_a;option_b;option_c;option_d;correct;category;difficulty;explanation;source;tags;status\nmc;Valid question;A;B;C;D;A;Historie;1;Fact;;;draft\nmc;Broken question;A;A;C;D;Z;Unknown;8;;;;draft', 'utf8') });
  await expect(page.locator('#csv-summary')).toContainText('1 nye, 0 opdateret, 1 med fejl');
  await expect(page.locator('#csv-preview-rows tr').nth(1).locator('td').first()).toHaveText('3');
  await expect(page.locator('#csv-preview-rows tr').nth(1).locator('td').last()).toContainText('Emnet genkendes ikke');
  await page.locator('#apply-csv').click();
  await expect(page.locator('#item-count')).toContainText('1703 af 1703');
});

test('question validation catches repeated answers and normalized duplicate questions', async ({ page }) => {
  await page.goto('/editor.html');
  await page.locator('#new-item').click();
  const fillNewQuestion = async (title, repeated = false) => {
    await page.locator('#question-da').fill(title);
    await page.locator('#correct-da').fill('Answer A');
    await page.locator('#wrong-da-0').fill(repeated ? 'Answer A' : 'Answer B');
    await page.locator('#wrong-da-1').fill('Answer C');
    await page.locator('#wrong-da-2').fill('Answer D');
  };
  await fillNewQuestion('Hvilken by starter Quizjagten?', true);
  await page.locator('#save-item').click();
  await expect(page.locator('#validation-errors')).toContainText('Alle fire danske svar skal være forskellige');
  await fillNewQuestion('Hvilken by starter Quizjagten?');
  await page.locator('#save-item').click();
  await expect(page.locator('#toast')).toContainText('gemt lokalt');

  await page.locator('#new-item').click();
  await fillNewQuestion('Hvilken   by starter Quizjagten?');
  await page.locator('#save-item').click();
  await expect(page.locator('#validation-errors')).toContainText('Der findes allerede et spørgsmål');
});

test('timeline validation hides the year until reveal and requires a source for live cards', async ({ page }) => {
  await page.goto('/editor.html');
  await page.locator('[data-kind="timeline"]').click();
  await page.locator('#new-item').click();
  const year = await page.locator('#year').inputValue();
  await page.locator('#event').fill(`Begivenheden sker i ${year}`);
  await page.locator('#status').selectOption('live');
  await page.locator('#save-item').click();
  await expect(page.locator('#validation-errors')).toContainText('Skriv ikke årstallet i begivenhedsteksten');
  await expect(page.locator('#validation-errors')).toContainText('Tilføj en gyldig HTTP- eller HTTPS-kilde');
});

test('quality queue imports question_quality CSV, filters missing explanations and persists review marks', async ({ page }) => {
  await page.goto('/editor.html');
  const bank = JSON.parse(require('node:fs').readFileSync('../questions.json', 'utf8'));
  const missing = bank.find(question => !question.forklaring.trim());
  const csv = `question_id;answered;correct;pct_rigtige;foreslaaet_niveau;fejlmeldinger;updated_at\nhis-0001;40;5;13;4;2;2026-11-28T10:00:00Z\n${missing.id};10;5;50;;0;2026-11-28T10:00:00Z`;
  await page.locator('[data-kind="quality"]').click();
  await page.locator('#csv-file').setInputFiles({ name: 'question_quality.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  await expect(page.locator('#csv-summary')).toContainText('2 opdateret, 0 med fejl');
  await page.locator('#apply-csv').click();
  await expect(page.locator('#quality-panel')).toBeVisible();
  await expect(page.locator('#quality-list .quality-card[data-id="his-0001"]')).toContainText('2 fejlmeldinger');
  await expect(page.locator('#quality-list .quality-card[data-id="his-0001"]')).toContainText('13% rigtige ved 40 svar');
  await page.locator('#quality-list .quality-card[data-id="his-0001"] [data-qaction="edit"]').click();
  await expect(page.locator('.difficulty-suggestion')).toContainText('Nuværende: niveau 1 · foreslået: niveau 4 · 40 besvarelser');
  await page.locator('#apply-suggested-level').click();
  const updatedLevels = await page.evaluate(() => JSON.parse(localStorage.getItem('qj-editor-draft-v1')));
  expect(updatedLevels.da.find(item => item.id === 'his-0001').niveau).toBe(4);
  expect(updatedLevels.en.find(item => item.id === 'his-0001').niveau).toBe(4);
  await page.locator('[data-kind="quality"]').click();
  await page.locator('#quality-list .quality-card[data-id="his-0001"] [data-qaction="review"]').click();
  await page.locator('#quality-filter').selectOption('missing');
  await expect(page.locator(`#quality-list .quality-card[data-id="${missing.id}"]`)).toBeVisible();
  await page.locator('#quality-filter').selectOption('reviewed');
  await expect(page.locator('#quality-list .quality-card[data-id="his-0001"]')).toBeVisible();
  await page.reload();
  await page.locator('[data-kind="quality"]').click();
  await page.locator('#quality-filter').selectOption('reviewed');
  await expect(page.locator('#quality-list .quality-card[data-id="his-0001"]')).toBeVisible();
});

test('numeric year questions can seed draft timeline cards for manual rewriting', async ({ page }) => {
  await page.goto('/editor.html');
  const bank = JSON.parse(require('node:fs').readFileSync('../questions.json', 'utf8'));
  expect(bank.filter(question => /^\d{4}$/.test(question.korrekt) && Number(question.korrekt) <= new Date().getFullYear())).toHaveLength(38);
  await page.locator('#search').fill('Hvilket år fik Danmark sin første grundlov?');
  await page.locator('#item-list [data-id="his-0001"]').click();
  await page.locator('#convert-timeline').click();
  await expect(page.locator('#year')).toHaveValue('1849');
  await expect(page.locator('#event')).toHaveValue('');
  await expect(page.locator('#status')).toHaveValue('draft');
  await page.locator('#event').fill('Danmarks første grundlov bliver underskrevet');
  await page.locator('#save-item').click();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('qj-editor-draft-v1')));
  expect(draft.timeline.at(-1)).toMatchObject({ year: 1849, event: 'Danmarks første grundlov bliver underskrevet', status: 'draft', source_url: '', is_anchor: false });
});
