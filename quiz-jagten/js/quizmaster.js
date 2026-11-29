'use strict';
(() => {
  function play({ names, questions, points, optionsFor, categoryName, logAnswer, topbar, dots, render, keepAwake, releaseWake, reportHtml, bindReport, language, onAgain, onHome, toast }) {
    const en = language === 'en';
    const t = (da, english) => en ? english : da;
    const score = names.map(() => 0);
    const actions = [];
    const leader = () => {
      const high = Math.max(...score);
      const atHigh = score.map((n, i) => n === high ? i : -1).filter(i => i >= 0);
      return atHigh.length === 1 ? atHigh[0] : -1;
    };
    const fanfare = () => {
      try {
        const audio = new AudioContext();
        [523.25, 659.25, 783.99].forEach((frequency, i) => {
          const osc = audio.createOscillator(), gain = audio.createGain(), start = audio.currentTime + i * .11;
          osc.type = 'sine'; osc.frequency.value = frequency;
          gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(.12, start + .02); gain.gain.exponentialRampToValueAtTime(.0001, start + .19);
          osc.connect(gain); gain.connect(audio.destination); osc.start(start); osc.stop(start + .2);
        });
        setTimeout(() => audio.close(), 700);
      } catch { /* Audio is optional. */ }
    };
    const board = () => {
      if (names.length === 2) {
        const total = score[0] + score[1];
        const marker = total ? Math.max(5, Math.min(95, 50 + ((score[1] - score[0]) / total) * 45)) : 50;
        return `<section class="qm-tug"><div class="qm-tug-names"><span>${escape(names[0])}<b>${score[0]}</b></span><strong>VS</strong><span>${escape(names[1])}<b>${score[1]}</b></span></div><div class="qm-tug-track"><i style="left:${marker}%"></i></div></section>`;
      }
      return `<section class="qm-bubbles">${names.map((name, i) => `<div class="qm-bubble" data-leader="${leader() === i}"><span>${escape(name)}</span><b>${score[i]}</b></div>`).join('')}</section>`;
    };
    const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const awardMarkup = value => `<div class="qm-awards"><p>${t('Tryk for point · hold knappen nede for at fortryde','Tap to award points · hold to undo')}</p><div>${names.map((name, i) => `<button class="qm-award" data-team="${i}"><span>${escape(name)}</span><b>${score[i]}</b><small>+${value} ${t('point','points')}</small></button>`).join('')}</div></div>`;
    let update = () => {};
    const bindAwards = (value, awarded, round) => document.querySelectorAll('.qm-award').forEach(button => {
      const team = Number(button.dataset.team);
      let timer = 0, held = false;
      button.onpointerdown = () => {
        held = false;
        timer = setTimeout(() => {
          held = true;
          let index = -1; for (let i = actions.length - 1; i >= 0; i--) if (actions[i].team === team) { index = i; break; }
          if (index < 0) { toast(t('Ingen point at fortryde for holdet.','No points to undo for this team.')); return; }
          const [action] = actions.splice(index, 1); score[team] = Math.max(0, score[team] - action.value); if (!actions.some(item => item.team === team && item.round === round)) awarded.delete(team); update();
        }, 650);
        button.classList.add('qm-holding');
      };
      button.onpointerup = button.onpointerleave = button.onpointercancel = () => { clearTimeout(timer); button.classList.remove('qm-holding'); if (held) setTimeout(() => { held = false; }, 0); };
      button.onclick = () => {
        if (held) { held = false; return; }
        const previous = leader(); actions.push({ team, value, round }); score[team] += value; awarded.add(team); update();
        if (leader() !== -1 && leader() !== previous) fanfare();
      };
    });
    keepAwake();
    (async () => {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i], { opts, correct } = optionsFor(q), value = points[q.niveau], awarded = new Set();
        await new Promise(resolve => {
          render(`<div class="screen wide qm-screen">${topbar(`${t('Spørgsmål','Question')} ${i + 1} ${t('af','of')} ${questions.length}`, '', i / questions.length * 100)}<div id="qm-board">${board()}</div><div class="qmeta"><span>${escape(categoryName(q.kategori))} · ${value} ${t('point','points')}</span>${dots(q.niveau)}</div><h2 class="question">${escape(q.spoergsmaal)}</h2>${opts.map((option, index) => `<button class="tile qm-option" data-option="${index}" disabled>${escape(option)}</button>`).join('')}<div id="qm-after"><button class="btn primary" id="qm-reveal">${t('Vis svar','Reveal answer')}</button></div></div>`);
          update = () => {
            const target = document.querySelector('#qm-board'); if (target) target.innerHTML = board();
            document.querySelectorAll('.qm-award').forEach(button => { const item = score[Number(button.dataset.team)]; const label = button.querySelector('b'); if (label) label.textContent = item; });
          };
          document.querySelector('#qm-reveal').onclick = () => {
            document.querySelectorAll('.qm-option').forEach(button => { button.classList.toggle('correct', Number(button.dataset.option) === correct); });
            document.querySelector('#qm-after').innerHTML = `${opts.length ? '' : `<div class="answer">${escape(q.korrekt)}</div>`}<h3 class="qm-correct">${t('Rigtigt svar','Correct answer')}: ${escape(q.korrekt)}</h3>${q.forklaring ? `<p class="explain">${escape(q.forklaring)}</p>` : ''}${awardMarkup(value)}<button class="btn primary" id="qm-next">${i === questions.length - 1 ? t('Se vinderen','See final scores') : t('Næste spørgsmål','Next question')}</button>${reportHtml()}`;
            bindReport(q); bindAwards(value, awarded, i);
            document.querySelector('#qm-next').onclick = () => { logAnswer(q.id, awarded.size > 0); resolve(); };
          };
        });
      }
      releaseWake();
      const order = names.map((name, i) => ({ name, score: score[i] })).sort((a, b) => b.score - a.score);
      render(`<div class="screen wide qm-screen">${topbar()}<h1 class="title">${escape(order[0].name)} ${t('vinder','wins')}</h1>${board()}<ol class="board">${order.map(team => `<li>${escape(team.name)}<span class="p">${team.score}</span></li>`).join('')}</ol><button class="btn primary" id="qm-again">${t('Nyt spil','New game')}</button><button class="btn" id="qm-home">${t('Til forsiden','Home')}</button></div>`);
      document.querySelector('#qm-again').onclick = onAgain;
      document.querySelector('#qm-home').onclick = onHome;
    })();
  }
  window.QJQuizmaster = { play };
})();
