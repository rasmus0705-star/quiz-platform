(() => {
  'use strict';

  const demoNames = new Set([
    'setup-tl', 'lobby-tv', 'lobby-tv-12', 'lobby-tv-empty', 'rules-tl', 'tl-tv-question', 'tl-tv-question-13', 'tl-tv-reveal',
    'tl-phone-place', 'tl-phone-place-13', 'tl-phone-place-selected', 'tl-phone-result', 'tl-tv-reveal-12', 'tl-tv-reveal-miss', 'quiz-tv-intro', 'quiz-tv-question', 'quiz-tv-reveal'
  ]);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  function shell(content, modifier = '') {
    const root = document.querySelector('#app');
    root.innerHTML = `<div class="qj-demo ${modifier}" data-demo-ready="true">${content}</div>`;
    root.querySelectorAll('h1,h2,h3').forEach(heading => {
      if (/\d/.test(heading.textContent)) heading.classList.add('has-number');
    });
    document.documentElement.dataset.demo = new URLSearchParams(location.search).get('demo') || '';
  }

  function topbar(right = '') {
    return `<header class="dm-top"><a class="dm-logo" href="/">Quizjagten</a><span>${right}</span></header>`;
  }

  function avatar(player) {
    return `<span class="dm-avatar ${escapeHtml(player.animal)}" aria-hidden="true">${escapeHtml(player.emoji)}</span>`;
  }

  function playersMarkup(players, compact = false) {
    return players.map(player => `<li class="dm-player ${compact ? 'compact' : ''}">${avatar(player)}<span><b>${escapeHtml(player.name)}</b><small>${escapeHtml(player.animalLabel)} · ${player.language === 'en' ? 'EN' : 'DA'}</small></span><strong class="dm-score num">${Number(player.score).toLocaleString('da-DK')}</strong>${player.answered ? '<i class="dm-check" aria-label="Har svaret">✓</i>' : ''}</li>`).join('');
  }

  function progress(round, total) {
    return `<div class="dm-progress"><b>Runde ${round} af ${total}</b><div><i style="width:${Math.max(8, round / total * 100)}%"></i></div></div>`;
  }

  function renderSetup(state) {
    shell(`${topbar()}<main class="dm-setup"><button class="dm-close">×</button><p class="dm-eyebrow">STORSKÆRM + TELEFONER</p><h1>Opret et live-spil</h1><p class="dm-muted">Vælg spillet, og vis derefter rumkoden på storskærmen.</p><section class="dm-card"><label>Spiltype</label><div class="dm-choice selected">⌛ <b>Tidslinjen</b><span>Fælles tidslinje · ingen svartid</span><i>✓</i></div><label>Runder</label><div class="dm-segment"><b>5 runder</b><b class="selected">10 runder</b><b>15 runder</b></div><p>Alle spiller uden tidspres. Værten kan afsløre næste runde.</p><div class="dm-ready">✓ &nbsp;${state.readyCards} tidslinjekort klar</div><button class="dm-button wide">Opret rum</button></section></main>`, 'setup');
  }

  function renderTimelinePhone(state) {
    const selected = Number.isInteger(state.selectedGap) ? state.selectedGap : -1;
    const gapLabel = index => index === 0 ? `Før ${state.startCards[0].year}` : index === state.startCards.length ? `Efter ${state.startCards.at(-1).year}` : `${state.startCards[index - 1].year}–${state.startCards[index].year}`;
    const gap = index => `<button class="dm-phone-gap ${selected === index ? 'selected' : ''}" aria-pressed="${selected === index}">${selected === index ? '✓ ' : ''}${index + 1} · ${gapLabel(index)}</button>`;
    const rows = gap(0) + state.startCards.map((card, index) => `<article class="dm-phone-card"><b class="num">${card.year}</b><span>${escapeHtml(card.event)}</span></article>${gap(index + 1)}`).join('');
    shell(`<header class="dm-phone-head"><button class="dm-close">×</button><b>${state.round} / ${state.total}</b></header>${progress(state.round, state.total)}<main class="dm-phone-place"><p class="dm-eyebrow">DANMARK</p><h1>${escapeHtml(state.event)}</h1><p>Vælg et hul, og gæt derefter årstallet.</p><div class="dm-phone-track">${rows}</div>${selected >= 0 ? `<section class="dm-year-picker"><label>Dit årstal</label><p class="dm-placement-status">Din placering: ${gapLabel(selected)}</p><output class="num">${state.guess}</output><div class="dm-slider"><button>−1</button><input type="range" min="${state.yearRange[0]}" max="${state.yearRange[1]}" value="${state.guess}" aria-valuetext="${state.guess}"><button>+1</button></div><button class="dm-button wide">Lås svar</button></section>` : ''}</main>`, 'phone timeline-phone');
    if (selected >= 0) requestAnimationFrame(() => { const root = document.querySelector('.qj-demo'), chosen = document.querySelectorAll('.dm-phone-gap')[selected], panel = document.querySelector('.dm-year-picker'); if (chosen && panel) { root.scrollTop = Math.max(0, root.scrollTop + chosen.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientHeight * .32); const overlap = chosen.getBoundingClientRect().bottom - (innerHeight - panel.getBoundingClientRect().height) + 12; if (overlap > 0) root.scrollTop = Math.min(root.scrollHeight, root.scrollTop + overlap); } root.dataset.phoneReady = 'true'; });
  }

  function renderTimelineResult(state, common) {
    const verdict = !state.answered ? 'Intet svar' : state.correctGap && state.yearError === 0 ? 'Ramt plet!' : state.correctGap || state.yearError <= 5 ? 'Tæt på!' : 'Forkert hul';
    const status = !state.answered ? 'no-answer' : state.correctGap && state.yearError === 0 ? 'perfect' : state.correctGap || state.yearError <= 5 ? 'near' : 'wrong';
    const yearLine = state.yearError === 0 ? `Årstal ${state.guess} · præcist` : `Årstal ${state.guess} · ${state.yearError} år fra`;
    shell(`<header class="dm-phone-head"><button class="dm-close">×</button><b>${state.round} / ${state.total}</b><strong>${state.points} p</strong></header><main class="dm-phone-result ${status}"><p class="dm-eyebrow">TIDSLINJEN · RUNDERESULTAT</p><h1 class="dm-result-verdict">${verdict}</h1><p class="dm-result-event">${escapeHtml(state.event)} <b>· ${state.actualYear}</b></p><p class="dm-result-placement">Dit valg: efter 1989 · Rigtig plads: efter 1989<small>Kortet føjes til fællestidslinjen på den rigtige plads efter afsløringen.</small></p><section class="dm-card dm-result-points"><p><span>${state.correctGap ? 'Rigtigt hul' : 'Forkert hul'}</span><b>+${state.gapPoints}</b></p><p><span>${yearLine}</span><b>+${state.yearPoints}</b></p><p><strong>I alt</strong><b>+${state.points}</b></p></section><p class="dm-rank">${state.place === 1 ? `Du fører · ${state.place}. af ${common.players.length}` : `${state.place}. af ${common.players.length}`}</p><h2 class="dm-top-three-title">Top 3</h2><ol>${playersMarkup(state.standings)}</ol></main>`, 'phone timeline-result');
  }

  async function start(name) {
    const allowed = ['localhost', '127.0.0.1', '::1'].includes(location.hostname) || new URLSearchParams(location.search).get('dev') === '1';
    if (!allowed) return;
    if (['lobby-tv', 'lobby-tv-12', 'lobby-tv-empty', 'rules-tl', 'tl-tv-question', 'tl-tv-question-13', 'tl-tv-reveal', 'tl-tv-reveal-12', 'tl-tv-reveal-miss', 'quiz-tv-intro', 'quiz-tv-question', 'quiz-tv-reveal'].includes(name)) {
      location.replace('tv.html?demo=' + encodeURIComponent(name) + '&dev=1');
      return;
    }
    if (!demoNames.has(name)) {
      document.querySelector('#app').innerHTML = `<div class="screen"><h1 class="title">Ukendt demo</h1><p class="lead">Demoen “${escapeHtml(name)}” findes ikke.</p></div>`;
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = 'tools/demo.css'; document.head.append(link);
    const [stateResponse, commonResponse] = await Promise.all([
      fetch(`tools/fixtures/${name}.json`, { cache: 'no-store' }),
      fetch('tools/fixtures/common.json', { cache: 'no-store' })
    ]);
    if (!stateResponse.ok || !commonResponse.ok) throw new Error(`Demo fixture “${name}” could not be loaded.`);
    const [state, common] = await Promise.all([stateResponse.json(), commonResponse.json()]);
    document.title = `Demo · ${state.title} · Quizjagten`;
    document.documentElement.lang = 'da';
    document.body.classList.add('qj-demo-body');
    switch (state.view) {
      case 'setup-tl': renderSetup(state); break;
      case 'tl-phone-place': renderTimelinePhone(state); break;
      case 'tl-phone-result': renderTimelineResult(state, common); break;
      default: throw new Error(`Unsupported demo view “${state.view}”.`);
    }
  }

  window.QJDemoMode = { start, names: [...demoNames] };
})();
