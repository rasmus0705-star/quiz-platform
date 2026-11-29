(() => {
  'use strict';
  const games = { dag: 'daily', traen: 'practice', surv: 'survival', spoerg: 'read_aloud', duel: 'duel', udfordr: 'challenge', timeline: 'timeline', host: 'live', join: 'live', scan: 'live', 'custom-play': 'custom_quiz', qm: 'quizmaster' };
  let config = null, client = null, activeGame = null, lastScreen = null, completed = false, errorsInstalled = false;
  const allowedScreens = new Set(['home','setup','question','answer','result','lobby','scoreboard','other']);
  function send(type, game = activeGame, props = {}) {
    if (!config?.enabled || !game || !config.url || !config.key || ['localhost','127.0.0.1'].includes(location.hostname)) return;
    fetch(`${config.url.replace(/\/$/, '')}/rest/v1/rpc/qj_log_event`, {
      method: 'POST', keepalive: true,
      headers: { apikey: config.key, Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_type: type, p_game: game, p_props: props })
    }).catch(() => {});
  }
  function scrub(value) {
    return String(value || '')
      .replace(/https?:\/\/[^\s)]+/gi, value => value.split(/[?#]/, 1)[0])
      .replace(/\b((?:access[_-]?)?token|secret|(?:api[_-]?)?key|password|code)(\s*[=:]\s*)[^\s&#,;]+/gi, '$1$2[redacted]')
      .replace(/\beyJ[a-zA-Z0-9._-]{20,}\b/g, '[redacted]')
      .replace(/\b[a-f0-9]{32,}\b/gi, '[redacted]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
      .slice(0, 2048);
  }
  function logError(message, stack = '') {
    if (!config?.enabled || !config?.errors || !config.url || !config.key || ['localhost','127.0.0.1'].includes(location.hostname)) return;
    const cleanMessage = scrub(message).slice(0, 400) || 'Unknown client error';
    const cleanStack = scrub(stack);
    let stackBytes = 0, safeStack = '';
    for (const char of cleanStack) { const code = char.codePointAt(0), size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4; if (stackBytes + size > 2000) break; safeStack += char; stackBytes += size; }
    let state = { count: 0, seen: [] };
    try { state = JSON.parse(sessionStorage.getItem('qj-error-log-state') || 'null') || state; } catch {}
    if (!Number.isInteger(state.count) || !Array.isArray(state.seen)) state = { count: 0, seen: [] };
    let hash = 0; for (const char of `${cleanMessage}|${cleanStack.slice(0, 500)}`) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    if (state.count >= 20 || state.seen.includes(hash)) return;
    state = { count: state.count + 1, seen: [...state.seen, hash].slice(-40) };
    try { sessionStorage.setItem('qj-error-log-state', JSON.stringify(state)); } catch {}
    const ua = navigator.userAgent || '';
    const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
    const major = ua.match(/(?:Edg|Firefox|Chrome|Version)\/(\d+)/)?.[1] || '';
    fetch(`${config.url.replace(/\/$/, '')}/rest/v1/rpc/qj_log_error`, {
      method: 'POST', keepalive: true,
      headers: { apikey: config.key, Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_message: cleanMessage, p_stack: safeStack, p_url: location.pathname.slice(0, 240), p_ua_short: `${browser} ${major}`.trim().slice(0, 40), p_app_version: String(config.version || 'v0.9.0').slice(0, 20) })
    }).catch(() => {});
  }
  function installErrors() {
    if (errorsInstalled || !config?.enabled || !config?.errors) return;
    errorsInstalled = true;
    window.addEventListener('error', event => {
      const stack = event.error?.stack || (event.filename ? `${event.message} at ${event.filename.split(/[?#]/, 1)[0]}:${event.lineno || 0}` : '');
      logError(event.message || 'Script error', stack);
    });
    window.addEventListener('unhandledrejection', event => {
      const reason = event.reason;
      logError(reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : 'Unhandled promise rejection', reason instanceof Error ? reason.stack : '');
    });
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
    configure(value) { config = value; installErrors(); },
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
