const { test, expect } = require('@playwright/test');

test('dev-only local room transport broadcasts and tracks presence without Supabase', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const supabaseRequests = [];
  await context.route('**/*', route => {
    const url = route.request().url();
    if (/supabase\.co/i.test(url)) { supabaseRequests.push(url); return route.abort(); }
    return route.continue();
  });
  const host = await context.newPage();
  const player = await context.newPage();
  await Promise.all([
    host.goto('/?dev=1&transport=local'),
    player.goto('/?dev=1&transport=local'),
  ]);
  await expect(host.locator('.home-v2')).toBeVisible();
  await expect(player.locator('.home-v2')).toBeVisible();
  expect(await host.evaluate(() => window.QJLocalTransport.enabled)).toBe(true);
  await host.locator('.home-feature-live').click();
  await expect(host.locator('#live-game-type')).toBeVisible();

  await host.evaluate(async () => {
    const client = window.QJLocalTransport.createClient();
    const channel = client.channel('quiz-E2E1', { config: { presence: { key: 'host' } } });
    window.__localHost = { client, channel };
    window.__hostReceived = new Promise(resolve => channel.on('broadcast', { event: 'hello' }, resolve));
    await channel.subscribe(); await channel.track({ role: 'host' });
  });
  await player.evaluate(async () => {
    const client = window.QJLocalTransport.createClient();
    const channel = client.channel('quiz-E2E1', { config: { presence: { key: 'player-1' } } });
    window.__localPlayer = { client, channel };
    window.__playerReceived = new Promise(resolve => channel.on('broadcast', { event: 'snapshot' }, resolve));
    await channel.subscribe(); await channel.track({ role: 'player', name: 'Test' });
    await channel.send({ type: 'broadcast', event: 'hello', payload: { name: 'Test' } });
  });
  await expect.poll(() => host.evaluate(() => window.__localHost.channel.presenceState()['player-1']?.some(item => item.role === 'player'))).toBe(true);
  await expect.poll(() => host.evaluate(() => window.__hostReceived.then(message => message.payload.name))).toBe('Test');
  await host.evaluate(() => window.__localHost.channel.send({ type: 'broadcast', event: 'snapshot', payload: { phase: 'question' } }));
  await expect.poll(() => player.evaluate(() => window.__playerReceived.then(message => message.payload.phase))).toBe('question');
  expect(supabaseRequests).toEqual([]);
  await Promise.all([
    host.evaluate(() => window.__localHost.client.removeChannel(window.__localHost.channel)),
    player.evaluate(() => window.__localPlayer.client.removeChannel(window.__localPlayer.channel)),
  ]);
  await context.close();
});
