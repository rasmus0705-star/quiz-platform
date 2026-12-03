const { test, expect } = require('@playwright/test');

test('custom quiz builder previews five questions and returns share and private edit links', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.supabase={createClient:()=>({rpc:async(name,args)=>{window.__customQuizRpc={name,args};return {data:{code:'DEADBEEF',edit_secret:'private-token',expires_at:'2027-02-27T00:00:00Z'},error:null}}})};`
  }));
  await page.goto('/builder.html');
  await expect(page.locator('.question-card')).toHaveCount(5);
  await page.locator('#quiz-title').fill('Familiequiz');
  for (let i = 0; i < 5; i++) {
    const card = page.locator('.question-card').nth(i);
    await card.locator('[data-field="question"]').fill(`Spørgsmål ${i + 1}?`);
    for (let j = 0; j < 4; j++) await card.locator('[data-field="option"]').nth(j).fill(`Svar ${j + 1}`);
  }
  await expect(page.locator('#preview')).toContainText('Familiequiz');
  await expect(page.locator('#preview')).toContainText('Spørgsmål 5?');
  await page.getByRole('button', { name: /Gem quiz|Save quiz/ }).click();
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#result')).toContainText('DEADBEEF');
  await expect(page.locator('#result a').nth(0)).toHaveAttribute('href', /egen=DEADBEEF/);
  await expect(page.locator('#result a').nth(1)).toHaveAttribute('href', /edit=DEADBEEF.*secret=private-token/);
  const payload = await page.evaluate(() => window.__customQuizRpc);
  expect(payload.name).toBe('qj_create_custom_quiz_limited');
  expect(payload.args.p_questions).toHaveLength(5);
  expect(payload.args.p_device_id).toMatch(/^[a-z0-9-]{16,64}$/i);
});

test('private edit link loads the quiz, saves edits, and extends expiry', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.supabase={createClient:()=>({rpc:async(name,args)=>{window.__editCalls=window.__editCalls||[];window.__editCalls.push({name,args});if(name==='qj_get_custom_quiz_for_edit')return {data:{code:'DEADBEEF',title:'Old title',expires_at:'2027-02-27T00:00:00Z',questions:Array.from({length:5},(_,i)=>({type:'choice',question:'Q'+i,options:['A','B','C','D'],correctIndex:0,explanation:''}))},error:null};if(name==='qj_extend_custom_quiz')return {data:{expires_at:'2027-05-28T00:00:00Z'},error:null};return {data:{code:'DEADBEEF',expires_at:'2027-02-27T00:00:00Z'},error:null}}})};`
  }));
  await page.goto('/builder.html?edit=DEADBEEF&secret=private-token');
  await expect(page.locator('#quiz-title')).toHaveValue('Old title');
  await page.locator('#quiz-title').fill('Updated title');
  await page.getByRole('button', { name: /Gem ændringer|Save changes/ }).click();
  await expect(page.locator('#result')).toContainText('DEADBEEF');
  await page.locator('#extend-expiry').click();
  const calls = await page.evaluate(() => window.__editCalls);
  expect(calls.map(call => call.name)).toEqual(['qj_get_custom_quiz_for_edit', 'qj_update_custom_quiz', 'qj_extend_custom_quiz']);
  expect(calls[0].args.p_edit_secret).toBe('private-token');
  expect(calls[1].args.p_title).toBe('Updated title');
});
test('home exposes Quiz Builder as its own menu item', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.home-mode[data-m="builder"]')).toContainText('Lav din egen quiz');
  await page.locator('.home-mode[data-m="builder"]').click();
  await expect(page).toHaveURL(/builder\.html$/);
});

test('live host asks for the private owner key when a custom quiz is selected', async ({ page }) => {
  await page.goto('/');
  await page.locator('.home-primary[data-m="host"]').click();
  await page.locator('#custom-quiz-details summary').click();
  await expect(page.locator('#custom-quiz-code')).toBeVisible();
  await expect(page.locator('#custom-quiz-secret')).toBeHidden();
  await page.locator('#custom-quiz-code').fill('DEADBEEF');
  await expect(page.locator('#custom-quiz-secret')).toBeVisible();
  await expect(page.locator('#custom-quiz-secret')).toHaveAttribute('type', 'password');
  await expect(page.locator('label[for="custom-quiz-secret"]')).toContainText('Privat ejernøgle');
});

test('live setup reads private edit QR and public share QR images without losing the form', async ({ page }) => {
  await page.addInitScript(() => {
    window.__qrPayload = `${location.origin}/builder.html?edit=DEADBEEF&secret=0123456789abcdef0123456789abcdef`;
    class MockBarcodeDetector {
      async detect() {
        if (this.sent) return [];
        this.sent = true;
        return [{ rawValue: window.__qrPayload }];
      }
    }
    Object.defineProperty(window, 'BarcodeDetector', { configurable: true, value: MockBarcodeDetector });
    window.createImageBitmap = async () => ({ close() {} });
  });
  await page.goto('/?debug=1');
  await page.locator('.home-primary[data-m="host"]').click();
  await page.locator('#custom-quiz-details summary').click();

  await page.locator('#scan-custom-quiz').click();
  await expect(page.locator('#custom-quiz-qr-dialog')).toBeVisible();
  await page.locator('#choose-custom-quiz-qr').click();
  await page.locator('#custom-quiz-qr-image').setInputFiles({ name: 'private-quiz.png', mimeType: 'image/png', buffer: Buffer.from('test image') });
  await expect(page.locator('#custom-quiz-code')).toHaveValue('DEADBEEF');
  await expect(page.locator('#custom-quiz-secret')).toHaveValue('0123456789abcdef0123456789abcdef');
  await expect(page.locator('#custom-quiz-qr-dialog')).toBeHidden();

  await page.evaluate(() => { window.__qrPayload = `${location.origin}/?egen=FACEB00C`; });
  await page.locator('#scan-custom-quiz').click();
  await page.locator('#choose-custom-quiz-qr').click();
  await page.locator('#custom-quiz-qr-image').setInputFiles({ name: 'share-quiz.png', mimeType: 'image/png', buffer: Buffer.from('test image') });
  await expect(page.locator('#custom-quiz-code')).toHaveValue('FACEB00C');
  await expect(page.locator('#custom-quiz-secret')).toHaveValue('');
  await expect(page.locator('#custom-quiz-secret').locator('..')).toBeVisible();
  await expect(page.locator('#live-game-type')).toBeVisible();
});

test('shared quiz hides the answer until a player submits, then checks it and accepts reports', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.supabase={createClient:()=>({rpc:async(name,args)=>{window.__playCalls=window.__playCalls||[];window.__playCalls.push({name,args});if(name==='qj_get_custom_quiz')return {data:{code:'DEADBEEF',title:'Familiequiz',questions:[{type:'choice',question:'Hovedstad i Danmark?',options:['Aarhus','København','Odense','Aalborg'],explanation:'København er hovedstaden.'}]},error:null};if(name==='qj_check_custom_quiz_answer')return {data:{correct:args.p_answer==='1',expected:'København',explanation:'København er hovedstaden.'},error:null};if(name==='qj_report_custom_quiz')return {data:1,error:null};return {data:null,error:{message:'Unexpected RPC '+name}}}})};`
  }));
  await page.goto('/?egen=DEADBEEF');
  await expect(page.locator('.custom-user-label')).toContainText('Lavet af en bruger');
  await page.getByRole('button', { name: 'Start quizzen' }).click();
  await expect(page.locator('.question')).toContainText('Hovedstad i Danmark?');
  let calls = await page.evaluate(() => window.__playCalls);
  expect(calls.map(call => call.name)).toEqual(['qj_get_custom_quiz']);
  await page.getByRole('button', { name: 'København' }).click();
  await expect(page.locator('.verdict')).toContainText('Rigtigt');
  await page.getByRole('button', { name: 'Meld fejl' }).click();
  await expect(page.locator('.custom-report-status')).toContainText('Tak, vi har modtaget');
  calls = await page.evaluate(() => window.__playCalls);
  expect(calls.map(call => call.name)).toEqual(['qj_get_custom_quiz', 'qj_check_custom_quiz_answer', 'qj_report_custom_quiz']);
  expect(calls[1].args).toMatchObject({ p_code: 'DEADBEEF', p_question_index: 0, p_answer: '1' });
  expect(calls[2].args.p_device_id).toMatch(/^[a-z0-9-]{16,64}$/i);
});
