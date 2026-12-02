(() => {
  'use strict';

  const demoNames = new Set([
    'home', 'setup-tl', 'lobby-tv', 'lobby-tv-12', 'lobby-tv-empty', 'rules-tl', 'tl-tv-question', 'tl-tv-question-13', 'tl-tv-reveal',
    'tl-phone-place', 'tl-phone-place-13', 'tl-phone-place-selected', 'tl-phone-result', 'tl-tv-reveal-12', 'tl-tv-reveal-miss', 'quiz-tv-question', 'quiz-tv-reveal'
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
    return `<header class="dm-top"><a class="dm-logo" href="?demo=home">Quizjagten</a><span>${right}</span></header>`;
  }

  function avatar(player) {
    return `<span class="dm-avatar ${escapeHtml(player.animal)}" aria-hidden="true">${escapeHtml(player.emoji)}</span>`;
  }

  function playersMarkup(players, compact = false) {
    return players.map(player => `<li class="dm-player ${compact ? 'compact' : ''}">${avatar(player)}<span><b>${escapeHtml(player.name)}</b><small>${escapeHtml(player.animalLabel)} · ${player.language === 'en' ? 'EN' : 'DA'}</small></span><strong class="dm-score num">${Number(player.score).toLocaleString('da-DK')}</strong>${player.answered ? '<i class="dm-check" aria-label="Har svaret">✓</i>' : ''}</li>`).join('');
  }

  function timelineCards(cards) {
    return cards.map(card => `<article class="dm-event"><b class="num">${card.year}</b><span>${escapeHtml(card.event)}</span></article>`).join('');
  }

  function progress(round, total) {
    return `<div class="dm-progress"><b>Runde ${round} af ${total}</b><div><i style="width:${Math.max(8, round / total * 100)}%"></i></div></div>`;
  }

  function qrPattern() {
    return Array.from({ length: 225 }, (_, index) => {
      const x = index % 15, y = Math.floor(index / 15);
      const finder = (x < 5 && y < 5) || (x > 9 && y < 5) || (x < 5 && y > 9);
      const fx = x < 5 ? x : x > 9 ? x - 10 : 0, fy = y < 5 ? y : y > 9 ? y - 10 : 0;
      const marked = finder ? fx === 0 || fx === 4 || fy === 0 || fy === 4 || (fx === 2 && fy === 2) : ((x * 7 + y * 11 + x * y) % 5 < 2);
      return `<i class="${marked ? 'on' : ''}"></i>`;
    }).join('');
  }

  function renderHomeLegacy(state, common) {
    shell(`${topbar('<span>Spiltyper</span><span>Sådan spiller du</span><span>Kilder</span>')}
      <main class="dm-home"><section class="dm-hero"><div><p class="dm-eyebrow">${state.questionCount} spørgsmål · 9 emner · Tidslinjen</p><h1>Quiz sammen.</h1><p class="dm-home-tagline">På tv eller telefon.</p><p>Vælg en hurtig quiz, spil en fælles tidslinje eller saml vennerne om storskærmen.</p><button class="dm-button">Start et spil for selskabet</button></div><aside class="dm-join"><h2>Har du en kode?</h2><p>Tast de fire bogstaver fra skærmen</p><div class="dm-code">${state.joinCode.split('').map((letter, i) => `<b class="${i === 2 ? 'current' : ''}">${escapeHtml(letter)}</b>`).join('')}</div><button class="dm-button">Deltag</button><button class="dm-button secondary">⌗ &nbsp; Scan QR-kode</button></aside></section>
      <section class="dm-home-games"><div><h2>Spil sammen</h2><div class="dm-game-grid"><article class="dm-game"><span>▣</span><h3>Live-quiz</h3><p>Alle svarer på deres egen telefon, og grafikken viser kampen live.</p></article><article class="dm-game"><span>⌛</span><h3>Tidslinjen <i>NY</i></h3><p>Placér begivenheder i den rigtige rækkefølge og gæt årstallet.</p></article></div></div><div><h2>Alene og to spillere</h2><div class="dm-game-list"><span>Dagens quiz</span><span>Træning</span><span>Survival</span><span>Duel på én telefon</span><span>Udfordr en ven</span></div></div></section></main>`, 'home');
  }

  function renderHome(state) {
    shell(`<header class="dm-home-nav-v2"><b>Quizjagten</b><span><i>DA</i> EN</span><nav>Spiltyper　 Sådan spiller du　 Kilder</nav></header><main class="dm-home-v2"><section class="dm-home-hero-v2"><div><p class="dm-eyebrow">SPIL SAMMEN · ${state.questionCount} SPØRGSMÅL</p><h1>Quiz sammen.</h1><p class="dm-home-tagline">På tv eller telefon.</p><p>Vælg en hurtig quiz, udfordr en ven eller saml alle om Tidslinjen.</p><button class="dm-button">Start et spil for selskabet</button></div><form class="dm-home-join-v2"><small>DELTAG I ET SPIL</small><h2>Har du en kode?</h2><p>Skriv de fire tegn fra storskærmen</p><input class="dm-join-code-v2" maxlength="4" aria-label="Spilkode" value="${escapeHtml(state.joinCode||'')}"/><div><button class="dm-button">Deltag</button><button class="dm-button secondary">Scan QR-kode</button></div></form></section><section class="dm-home-daily-v2"><span>☀</span><b>Dagens quiz</b><small>Ikke spillet i dag</small><button class="dm-button">Spil →</button></section><section class="dm-home-together-v2"><small>SPIL SAMMEN</small><h2>Selskabsspil med plads til alle</h2><div><article><i>◉ ◉ ◉</i><b>Live-quiz</b><p>Alle svarer på deres egen telefon – på storskærm.</p></article><article><i>1849 → 1945 → 1989</i><b>Tidslinjen <em>NY</em></b><p>Placér begivenheder sammen, og gæt årstallet.</p></article></div></section><section class="dm-home-groups-v2"><article><h2>Alene</h2><p>Dagens quiz</p><p>Træning</p><p>Survival</p></article><article><h2>To spillere</h2><p>Duel på én telefon</p><p>Udfordr en ven</p><p>Tidslinjen på én telefon · Kommer snart</p></article><article><h2>Lav selv og læs op</h2><p>Lav din egen quiz</p><p>Spil en quizkode</p><p>Læs op</p></article></section></main>`, 'home v2');
  }

  function renderSetup(state) {
    shell(`${topbar()}<main class="dm-setup"><button class="dm-close">×</button><p class="dm-eyebrow">STORSKÆRM + TELEFONER</p><h1>Opret et live-spil</h1><p class="dm-muted">Vælg spillet, og vis derefter rumkoden på storskærmen.</p><section class="dm-card"><label>Spiltype</label><div class="dm-choice selected">⌛ <b>Tidslinjen</b><span>10 runder · fælles tidslinje</span><i>✓</i></div><label>Spillere</label><p>2–30 spillere</p><label>Spørgsmålstid</label><div class="dm-segment"><b>10 sek.</b><b class="selected">20 sek.</b><b>30 sek.</b></div><div class="dm-ready">✓ &nbsp;${state.readyCards} tidslinjekort klar</div><button class="dm-button wide">Opret rum</button></section></main>`, 'setup');
  }

  function renderLobby(state, common) {
    if(state.view==='lobby-tv-empty')common={...common,players:[]};
    if(state.view==='lobby-tv-12')common={...common,players:Array.from({length:12},(_,i)=>({...common.players[i%common.players.length],name:i<common.players.length?common.players[i%common.players.length].name:`Spiller ${i+1}`}))};
    shell(`${topbar('<span class="dm-chip">⌛ Tidslinjen · 10 runder</span>')}<main class="dm-lobby"><section class="dm-lobby-join"><div class="dm-qr" aria-label="Dekorativ QR-kode">${qrPattern()}</div><p>Scan koden eller gå ind på</p><b class="dm-address">rasmus0705-star.github.io/quiz-platform/quiz-jagten/</b><p>og tast koden</p><strong class="dm-room-code num">${state.roomCode}</strong><small>Hold telefonen åben, mens du venter</small></section><section class="dm-lobby-players"><p class="dm-eyebrow">ALLE ER FORBUNDET</p><h1>Spillere <em>${common.players.length}</em></h1><ul>${playersMarkup(common.players, true)}</ul><button class="dm-button wide">Start Tidslinjen</button><p class="dm-muted center">Tryk mellemrum for at starte</p></section></main>`, 'tv lobby');
  }

  function renderRules(state) {
    shell(`${topbar()}<main class="dm-rules"><p class="dm-eyebrow">TIDSLINJEN · 10 RUNDER</p><h1>Sådan spiller I</h1><section class="dm-rule-grid"><article><b>1</b><h2>Placér begivenheden</h2><p>Vælg det hul på tidslinjen, hvor begivenheden hører hjemme.</p></article><article><b>2</b><h2>Gæt årstallet</h2><p>Jo tættere dit gæt er, desto flere point får du.</p></article><article><b>3</b><h2>Spil sammen</h2><p>Alle svarer på telefonen. Se afsløringen og stillingen på tv’et.</p></article></section><button class="dm-button">Start runde 1</button></main>`, 'tv rules');
    const ruleCards=document.querySelectorAll('.dm-rule-grid article');if(ruleCards[2]){ruleCards[2].querySelector('h2').textContent='Op til 1.000 point';ruleCards[2].querySelector('p').textContent='500 point for hullet og op til 500 for årstallet.';}['⌖','↗','✦'].forEach((icon,index)=>{const mark=document.createElement('i');mark.className='dm-rule-icon';mark.textContent=icon;ruleCards[index]?.prepend(mark);});
  }

  function renderTimelineQuestion(state, common) {
    const cards = state.lineCards || state.startCards;
    const gaps = Array.from({ length: cards.length + 1 }, (_, index) => `<b class="dm-tv-hole" style="--gap-position:${index / cards.length * 100}%"><i>${index + 1}</i></b>`).join('');
    const track = cards.map(card => `<article class="dm-event"><b class="num">${card.year}</b><span>${escapeHtml(card.event)}</span></article>`).join('');
    const dots = Array.from({ length: state.total }, (_, index) => `<i class="${index < state.round ? 'active' : ''}"></i>`).join('');
    const progressWidth = Math.max(0, Math.min(100, state.seconds / 20 * 100));
    const players = common.players.map(player => `<div class="dm-tv-player ${player.answered ? 'answered' : ''}">${avatar(player)}<b>${escapeHtml(player.name)}</b><i>${player.answered ? '✓' : ''}</i></div>`).join('');
    shell(`<header class="dm-tl-top"><strong>Tidslinjen <small>Runde ${state.round} af ${state.total}</small></strong><div class="dm-tl-dots">${dots}</div><span class="dm-tl-timer"><svg viewBox="0 0 96 96"><circle class="ring-bg" cx="48" cy="48" r="42"/><circle class="ring-progress" cx="48" cy="48" r="42" style="stroke-dashoffset:${264 - progressWidth * 2.64}px"/></svg><b class="num">${state.seconds}</b></span></header><div class="dm-tl-timebar"><i style="width:${progressWidth}%"></i></div><main class="dm-tv-question"><p class="dm-eyebrow">DANMARK · ${escapeHtml(state.category || 'HISTORIE')}</p><h1>${escapeHtml(state.event)}</h1><p class="dm-subtitle">Vælg hul 1–${cards.length + 1} på telefonen – og gæt årstallet</p><div class="dm-track ${cards.length > 7 ? 'compact' : ''}" style="--card-count:${cards.length}" data-card-count="${cards.length}">${track}${gaps}</div><footer class="dm-tv-footer"><span><b>${state.answered}</b> af <b>${common.players.length}</b> har svaret</span><div class="dm-tv-players">${players}</div></footer></main>`, 'tv timeline-question');
  }

  function renderTimelineReveal(state, common) {
    const players = state.roundScores || common.players, answers = state.playerAnswers || [], axis = state.axis || { min: 1990, max: 2025 };
    const getAnswer = player => answers.find(answer => answer.name === player.name) || player;
    const avatarTag = (player, correct) => `<span class="dm-reveal-avatar ${correct ? 'correct' : 'wrong'} ${escapeHtml(player.animal || '')}" title="${escapeHtml(player.name)}">${escapeHtml(player.emoji || '?')}</span>`;
    const votesFor = gap => { const matches = players.filter(player => { const answer = getAnswer(player); return answer.answered && answer.gap === gap; }); return `${matches.slice(0, 8).map(player => avatarTag(player, !!getAnswer(player).correctGap)).join('')}${matches.length > 8 ? `<b class="dm-reveal-more">+${matches.length - 8}</b>` : ''}`; };
    const cardVoters = players.filter(player => { const answer = getAnswer(player); return answer.answered && answer.correctGap; });
    const cards = state.revealCards.map((card, index) => `<article class="dm-reveal-card ${index === state.newCardIndex ? `new ${cardVoters.length ? 'hit' : 'miss'}` : ''}"><b class="num">${card.year}</b><span>${escapeHtml(card.event)}</span>${index === state.newCardIndex && cardVoters.length ? `<div class="dm-reveal-card-votes">${cardVoters.slice(0, 8).map(player => avatarTag(player, true)).join('')}${cardVoters.length > 8 ? `<b class="dm-reveal-more">+${cardVoters.length - 8}</b>` : ''}</div>` : ''}</article>`).join('');
    const gaps = Array.from({ length: state.revealCards.length + 1 }, (_, index) => `<div class="dm-reveal-gap ${state.correctGaps?.includes(index) ? 'correct' : ''}" style="--gap-position:${index / state.revealCards.length * 100}%"><i>${index + 1}</i><span>${votesFor(index)}</span></div>`).join('');
    const ticks = Array.from({ length: 8 }, (_, index) => { const value = axis.min + Math.round((axis.max - axis.min) * index / 7); return `<i class="dm-reveal-tick" style="left:${index / 7 * 100}%">${value}</i>`; }).join('');
    const guessItems = players.flatMap(player => { const answer = getAnswer(player); if (!answer.answered || !Number.isFinite(Number(answer.yearGuess))) return []; return [{ player, answer, year: Number(answer.yearGuess), left: Math.max(0, Math.min(100, (answer.yearGuess - axis.min) / (axis.max - axis.min) * 100)) }]; }).sort((a,b) => a.year-b.year);
    const guessGroups = [];
    for (const item of guessItems) { const group = guessGroups.at(-1), threshold = group ? Math.max(3.5, Math.min(22, group.players.length * 2.5)) : 0; if (group && item.left-group.left < threshold) { group.players.push(item); group.left = (group.left*(group.players.length-1)+item.left)/group.players.length; } else guessGroups.push({ left:item.left, players:[item] }); }
    const guesses = guessGroups.map(group => `<span class="dm-reveal-guess-pack" style="left:${group.left}%" title="${group.players.map(item => `${escapeHtml(item.player.name)}: ${item.year}`).join(' · ')}">${group.players.slice(0,8).map(({player,answer,year}) => `<i class="dm-reveal-guess ${answer.correctGap?'correct':'wrong'} ${escapeHtml(player.animal||'')}" title="${escapeHtml(player.name)}: ${year}">${escapeHtml((player.name||'?').slice(0,1))}</i>`).join('')}${group.players.length>8?`<b>+${group.players.length-8}</b>`:''}</span>`).join('');
    const trueLeft = Math.max(0, Math.min(100, (state.year - axis.min) / (axis.max - axis.min) * 100));
    const pointRows = players.map(player => { const answer = getAnswer(player), error = Math.abs(Number(answer.yearError) || 0); const reason = !answer.answered ? 'Intet svar' : `${answer.correctGap ? 'Rigtigt hul' : 'Forkert hul'} · ${error === 0 ? 'præcist årstal' : `${error} år fra`}`; return `<li>${avatar(player)}<span><b>${escapeHtml(player.name)}</b><small>${reason}</small></span><strong>+${Number(answer.points ?? player.score) || 0}</strong></li>`; }).join('');
    const noHit = !players.some(player => getAnswer(player).correctGap);
    const next = state.autoNext ? `<div class="dm-reveal-next">Næste kort om ${state.nextSeconds || 6} sek.<i><b style="width:${state.nextProgress || 34}%"></b></i></div>` : '<div class="dm-reveal-next">Tryk mellemrum for næste kort</div>';
    shell(`<header class="dm-reveal-top"><strong>Tidslinjen <small>Runde ${state.round} af ${state.total}</small></strong><div class="dm-tl-dots">${Array.from({ length: state.total }, (_, index) => `<i class="${index < state.round ? 'active' : ''}"></i>`).join('')}</div></header><main class="dm-reveal"><section class="dm-reveal-event"><p class="dm-eyebrow">DANMARK · HISTORIE</p><h1>${escapeHtml(state.event)}</h1><strong class="dm-year num">${state.year}</strong>${noHit ? '<p class="dm-no-hit">Ingen ramte det rigtige hul denne runde. Her kan I se, hvor kortet hører til.</p>' : ''}<p class="dm-explanation">${escapeHtml(state.explanation)}</p><small>Kilde: ${escapeHtml(state.sourceLabel)}</small></section><aside class="dm-reveal-points ${players.length > 8 ? 'many' : ''}"><h2>POINT I RUNDE</h2><ul>${pointRows}</ul></aside><section class="dm-reveal-axis"><b>ÅRSTALSGÆT</b><div class="line"></div>${ticks}<i class="true-year" style="left:${trueLeft}%"></i>${guesses}</section><div class="dm-reveal-track" style="--card-count:${state.revealCards.length}" data-player-count="${players.length}" data-card-count="${state.revealCards.length}">${cards}${gaps}</div>${next}</main>`, 'tv timeline-reveal');
    if (state.animateReveal) setTimeout(() => { const root = document.querySelector('.qj-demo'); root.dataset.revealAnimationDone = 'true'; }, 1400);
  }

  function renderTimelinePhone(state) {
    const selected = Number.isInteger(state.selectedGap) ? state.selectedGap : -1;
    const gapLabel = index => index === 0 ? `Før ${state.startCards[0].year}` : index === state.startCards.length ? `Efter ${state.startCards.at(-1).year}` : `${state.startCards[index - 1].year}–${state.startCards[index].year}`;
    const gap = index => `<button class="dm-phone-gap ${selected === index ? 'selected' : ''}" aria-pressed="${selected === index}">${selected === index ? '✓ ' : ''}${index + 1} · ${gapLabel(index)}</button>`;
    const rows = gap(0) + state.startCards.map((card, index) => `<article class="dm-phone-card"><b class="num">${card.year}</b><span>${escapeHtml(card.event)}</span></article>${gap(index + 1)}`).join('');
    shell(`<header class="dm-phone-head"><button class="dm-close">×</button><b>${state.round} / ${state.total}</b><strong>${state.seconds} s</strong></header>${progress(state.round, state.total)}<div class="dm-timebar"><i style="width:${state.seconds / 20 * 100}%"></i></div><main class="dm-phone-place"><p class="dm-eyebrow">DANMARK</p><h1>${escapeHtml(state.event)}</h1><p>Vælg et hul, og gæt derefter årstallet.</p><div class="dm-phone-track">${rows}</div>${selected >= 0 ? `<section class="dm-year-picker"><label>Dit årstal</label><output class="num">${state.guess}</output><div class="dm-slider"><button>−1</button><input type="range" min="${state.yearRange[0]}" max="${state.yearRange[1]}" value="${state.guess}" aria-valuetext="${state.guess}"><button>+1</button></div><button class="dm-button wide">Lås svar</button></section>` : ''}</main>`, 'phone timeline-phone');
    if (selected >= 0) requestAnimationFrame(() => { const root = document.querySelector('.qj-demo'), chosen = document.querySelectorAll('.dm-phone-gap')[selected], panel = document.querySelector('.dm-year-picker'); if (chosen && panel) { root.scrollTop = Math.max(0, root.scrollTop + chosen.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientHeight * .32); const overlap = chosen.getBoundingClientRect().bottom - (innerHeight - panel.getBoundingClientRect().height) + 12; if (overlap > 0) root.scrollTop = Math.min(root.scrollHeight, root.scrollTop + overlap); } root.dataset.phoneReady = 'true'; });
  }

  function renderTimelineResult(state, common) {
    const verdict = !state.answered ? 'Intet svar' : state.correctGap && state.yearError === 0 ? 'Ramt plet!' : state.correctGap || state.yearError <= 5 ? 'Tæt på!' : 'Forkert hul';
    const status = !state.answered ? 'no-answer' : state.correctGap && state.yearError === 0 ? 'perfect' : state.correctGap || state.yearError <= 5 ? 'near' : 'wrong';
    const yearLine = state.yearError === 0 ? `Årstal ${state.guess} · præcist` : `Årstal ${state.guess} · ${state.yearError} år fra`;
    shell(`<header class="dm-phone-head"><button class="dm-close">×</button><b>${state.round} / ${state.total}</b><strong>${state.points} p</strong></header><main class="dm-phone-result ${status}"><p class="dm-eyebrow">TIDSLINJEN · RUNDERESULTAT</p><h1 class="dm-result-verdict">${verdict}</h1><p class="dm-result-event">${escapeHtml(state.event)} <b>· ${state.actualYear}</b></p><section class="dm-card dm-result-points"><p><span>${state.correctGap ? 'Rigtigt hul' : 'Forkert hul'}</span><b>+${state.gapPoints}</b></p><p><span>${yearLine}</span><b>+${state.yearPoints}</b></p><p><strong>I alt</strong><b>+${state.points}</b></p></section><p class="dm-rank">${state.place === 1 ? `Du fører · ${state.place}. af ${common.players.length}` : `${state.place}. af ${common.players.length}`}</p><h2 class="dm-top-three-title">Top 3</h2><ol>${playersMarkup(state.standings)}</ol></main>`, 'phone timeline-result');
  }

  function renderQuizQuestion(state) {
    shell(`${topbar(`<span>Spørgsmål ${state.round} af ${state.total}</span><b class="dm-timer">${state.seconds}</b>`)}<main class="dm-quiz"><p class="dm-eyebrow">${escapeHtml(state.category)} · LET</p><h1>${escapeHtml(state.question)}</h1><div class="dm-answer-grid">${state.answers.map((answer, i) => `<article class="dm-answer a${i + 1}"><i>${['▲', '◆', '●', '■'][i]}</i>${escapeHtml(answer)}</article>`).join('')}</div><footer><span>${state.answered} af ${state.playerCount} har svaret</span><div class="dm-player-dots">${state.players.map(avatar).join('')}</div></footer></main>`, 'tv quiz-question');
  }

  function renderQuizReveal(state) {
    shell(`${topbar(`<span>Spørgsmål ${state.round} af ${state.total}</span><span>Afsløring</span>`)}<main class="dm-quiz"><p class="dm-eyebrow">${escapeHtml(state.category)} · LET</p><h1>${escapeHtml(state.question)}</h1><div class="dm-answer-grid">${state.answers.map((answer, i) => `<article class="dm-answer a${i + 1} ${i === state.correctIndex ? 'correct' : 'muted'}"><i>${['▲', '◆', '●', '■'][i]}</i>${escapeHtml(answer)}${i === state.correctIndex ? '<b>✓ Rigtigt svar</b>' : ''}</article>`).join('')}</div><section class="dm-reveal-quiz-summary"><b>Hurtigst: Sofie · 2,4 sek.</b><span>4 af 5 svarede rigtigt</span><button class="dm-button">Næste spørgsmål</button></section></main>`, 'tv quiz-reveal');
  }

  async function start(name) {
    if (!demoNames.has(name)) {
      document.querySelector('#app').innerHTML = `<div class="screen"><h1 class="title">Ukendt demo</h1><p class="lead">Demoen “${escapeHtml(name)}” findes ikke.</p></div>`;
      return;
    }
    const allowed = ['localhost', '127.0.0.1', '::1'].includes(location.hostname) || new URLSearchParams(location.search).get('dev') === '1';
    if (!allowed) return;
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
      case 'home': renderHome(state, common); break;
      case 'setup-tl': renderSetup(state); break;
      case 'lobby-tv': case 'lobby-tv-12': case 'lobby-tv-empty': renderLobby(state, common); break;
      case 'rules-tl': renderRules(state); break;
      case 'tl-tv-question': case 'tl-tv-question-13': renderTimelineQuestion(state, common); break;
      case 'tl-tv-reveal': case 'tl-tv-reveal-12': case 'tl-tv-reveal-miss': renderTimelineReveal(state, common); break;
      case 'tl-phone-place': renderTimelinePhone(state); break;
      case 'tl-phone-result': renderTimelineResult(state, common); break;
      case 'quiz-tv-question': renderQuizQuestion({ ...state, players: common.players }); break;
      case 'quiz-tv-reveal': renderQuizReveal(state); break;
      default: throw new Error(`Unsupported demo view “${state.view}”.`);
    }
  }

  window.QJDemoMode = { start, names: [...demoNames] };
})();
