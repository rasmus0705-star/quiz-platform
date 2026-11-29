(() => {
  const $ = selector => document.querySelector(selector);
  const labels = { daily: 'Dagens quiz', practice: 'Træning', survival: 'Survival', read_aloud: 'Spørg løs', duel: 'Duel', challenge: 'Udfordr en ven', timeline: 'Tidslinjen', live: 'Live-spil', custom_quiz: 'Brugerquiz', quizmaster: 'Quizmaster' };
  const screenLabels = { home: 'Forside', setup: 'Opsætning', question: 'Spørgsmål', answer: 'Svar', result: 'Resultat', lobby: 'Lobby', scoreboard: 'Pointtavle', other: 'Andet' };
  const config = window.QUIZ_CONFIG || {};
  window.QJAnalytics?.configure({ url: config.SUPABASE_URL, key: config.SUPABASE_ANON_KEY, enabled: false });
  async function load() {
    $('#stats-status').textContent = 'Henter statistik …';
    try {
      const response = await fetch(`${config.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/qj_get_event_summary`, { method: 'POST', headers: { apikey: config.SUPABASE_ANON_KEY, Authorization: `Bearer ${config.SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_days: Number($('#stats-days').value) }) });
      if (!response.ok) throw new Error('Kunne ikke hente statistik');
      const data = await response.json();
      const sums = Object.fromEntries(['started','completed','screen_exit'].map(type => [type, data.by_game.filter(row => row.type === type).reduce((n,row) => n + row.count, 0)]));
      const rate = sums.started ? Math.round(sums.completed / sums.started * 100) : 0;
      $('#stats-summary').innerHTML = `<article class="stats-card"><span>Spil startet</span><strong>${sums.started}</strong></article><article class="stats-card"><span>Spil gennemført</span><strong>${sums.completed}</strong></article><article class="stats-card"><span>Gennemførelsesandel</span><strong>${rate}%</strong></article>`;
      const games = new Set(data.by_game.map(row => row.game));
      $('#stats-games').innerHTML = [...games].map(game => { const row = type => data.by_game.find(item => item.game === game && item.type === type)?.count || 0; return `<li><b>${labels[game] || 'Spil'}</b><span>${row('completed')} gennemført · ${row('started')} startet</span></li>`; }).join('') || '<li>Ingen data i perioden endnu.</li>';
      $('#stats-screens').innerHTML = data.by_screen.map(row => `<li><b>${labels[row.game] || 'Spil'} · ${screenLabels[row.screen] || 'Andet'}</b><span>${row.exits}</span></li>`).join('') || '<li>Ingen registrerede frafald i perioden.</li>';
      $('#stats-status').textContent = `Seneste ${data.days} dage · statistik kan være forsinket et øjeblik.`;
    } catch (error) { $('#stats-status').textContent = `${error.message}. Kontrollér forbindelsen.`; }
  }
  document.addEventListener('DOMContentLoaded', () => { $('#stats-days').addEventListener('change', load); load(); });
})();
