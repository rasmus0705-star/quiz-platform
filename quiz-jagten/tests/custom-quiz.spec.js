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
  expect(payload.name).toBe('qj_create_custom_quiz');
  expect(payload.args.p_questions).toHaveLength(5);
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
  await expect(page.locator('.mode[data-m="builder"]')).toContainText('Lav din egen quiz');
  await page.locator('.mode[data-m="builder"]').click();
  await expect(page).toHaveURL(/builder\.html$/);
});
