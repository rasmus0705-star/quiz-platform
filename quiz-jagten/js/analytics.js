(() => {
  'use strict';
  const games = { dag: 'daily', traen: 'practice', surv: 'survival', spoerg: 'read_aloud', duel: 'duel', udfordr: 'challenge', timeline: 'timeline', host: 'live', join: 'live', scan: 'live', 'custom-play': 'custom_quiz', qm: 'quizmaster' };
  let config = null, client = null, activeGame = null, lastScreen = null, completed = false;
  const allowedScreens = new Set(['home','setup','question','answer','result','lobby','scoreboard','other']);
  function send(type, game = activeGame, props = {}) {
    if (!config?.enabled || !game || !config.url || !config.key || ['localhost','127.0.0.1'].includes(location.hostname)) return;
    fetch(`${config.url.replace(/\/$/, '')}/rest/v1/rpc/qj_log_event`, {
      method: 'POST', keepalive: true,
      headers: { apikey: config.key, Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_type: type, p_game: game, p_props: props })
    }).catch(() => {});
  }
  function classify(root) {
    const screen = root.querySelector('.screen');
    if (!screen) return 'other';
    if (screen.classList.contains('home-shell')) return 'home';
    if (screen.classList.contains('live-phone-question') || screen.classList.contains('timeline-phone') || screen.classList.contains('qm-screen') || screen.querySelector('.question')) return 'question';
    if (screen.classList.contains('live-phone-reveal')) return 'answer';
    const title = (screen.querySelector('h1')?.textContent || '').trim().toLocaleLowerCase('da');
    if (/^(færdig|resultat|spillet er slut|du vandt|du blev nummer|tidslinjen er slut|tidslinjen er færdig|quizzen er færdig|aftenens quiz er slut|ny rekord|slut$|quiz complete)/.test(title) || screen.classList.contains('final-screen') || screen.classList.contains('survival-finish') || screen.querySelector('#qm-again, #custom-again, .grid-share')) return 'result';
    if (/^(spørgsmål|question)\b/.test(title)) return 'question';
    if (/^(opret|deltag|vælg|choose|join|scan|quizmaster|træning|survival|dagens quiz|live på)/.test(title)) return 'setup';
    if (screen.querySelector('.board, .final-scoreboard-wrap')) return 'scoreboard';
    return 'other';
  }
  window.QJAnalytics = {
    configure(value) { config = value; },
    start(mode) {
      if (activeGame && !completed) send('screen_exit', activeGame, { screen: allowedScreens.has(lastScreen) ? lastScreen : 'other', result: 'abandoned' });
      activeGame = games[mode] || null; lastScreen = null; completed = false;
      if (activeGame) send('started', activeGame, { screen: 'setup' });
    },
    onRender(root) {
      if (!activeGame) return;
      const screen = classify(root);
      if (completed && screen !== 'result' && (screen === 'setup' || screen === 'lobby')) {
        completed = false;
        send('started', activeGame, { screen });
      }
      if (screen !== lastScreen) lastScreen = screen;
      if (screen === 'result' && !completed) { completed = true; send('completed', activeGame, { screen: 'result', result: 'completed' }); }
    },
    abandon() { if (activeGame && !completed) send('screen_exit', activeGame, { screen: allowedScreens.has(lastScreen) ? lastScreen : 'other', result: 'abandoned' }); activeGame = null; lastScreen = null; completed = false; },
    finish() { activeGame = null; lastScreen = null; completed = false; },
    summary(days = 30) {
      if (!config?.url || !config?.key) return Promise.reject(new Error('Statistik er ikke konfigureret'));
      if (!client) client = fetch(`${config.url.replace(/\/$/, '')}/rest/v1/rpc/qj_get_event_summary`, { method: 'POST', headers: { apikey: config.key, Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_days: Math.max(1, Math.min(90, Number(days) || 30)) }) }).then(async response => { if (!response.ok) throw new Error('Kunne ikke hente oversigten'); return response.json(); }).finally(() => { client = null; });
      return client;
    }
  };
  window.addEventListener('pagehide', () => {
    if (activeGame && !completed) send('screen_exit', activeGame, { screen: allowedScreens.has(lastScreen) ? lastScreen : 'other', result: 'abandoned' });
  });
})();
