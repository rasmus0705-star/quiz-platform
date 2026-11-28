'use strict';

(() => {
  const DRAFT_KEY = 'qj-editor-draft-v1';
  const QUESTION_PREFIXES = { historie: 'his', geografi: 'geo', natur: 'nat', sport: 'spo', underholdning: 'und', videnskab: 'vid', sprog_kultur: 'spr', mad_drikke: 'mad', blandet: 'bla' };
  const QUESTION_STATUSES = ['draft', 'review', 'live', 'retired', 'godkendt', 'kladde'];
  const TIMELINE_STATUSES = ['draft', 'review', 'live', 'retired'];
  const TYPE_LABELS = { mc: 'Flere svar', sandt_falsk: 'Sandt / falsk', fri: 'Frit svar' };
  const CATEGORIES = { historie: 'Historie', geografi: 'Geografi', natur: 'Natur', sport: 'Sport', underholdning: 'Underholdning', videnskab: 'Videnskab', sprog_kultur: 'Sprog og kultur', mad_drikke: 'Mad og drikke', blandet: 'Blandet' };
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const clone = value => JSON.parse(JSON.stringify(value));
  const state = { da: [], en: [], timeline: [], quality: [], reviewed: new Set(), kind: 'questions', selectedId: null, draftLoaded: false, timelineMissing: false };
  let toastTimer = null;
  let pendingImport = null;

  function toast(message) {
    const node = $('#toast'); node.textContent = message; node.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
  }
  function setDraftState(message = 'Lokalt gemt') { $('#draft-state').textContent = message; }
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ da: state.da, en: state.en, timeline: state.timeline, quality: state.quality, reviewed: [...state.reviewed] }));
      state.draftLoaded = true; setDraftState('Lokalt gemt');
    } catch { setDraftState('Kunne ikke gemme lokalt'); }
  }
  async function readJson(path, fallback) {
    try {
      const response = await fetch(path, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return await response.json();
    } catch (error) {
      if (fallback !== undefined) return fallback;
      throw new Error(`Kunne ikke indlæse ${path}: ${error.message}`);
    }
  }
  function restoreDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (!draft || !Array.isArray(draft.da) || !Array.isArray(draft.en) || !Array.isArray(draft.timeline)) return false;
      state.da = draft.da; state.en = draft.en; state.timeline = draft.timeline;
      state.quality = Array.isArray(draft.quality) ? draft.quality : [];
      state.reviewed = new Set(Array.isArray(draft.reviewed) ? draft.reviewed : []);
      state.draftLoaded = true; setDraftState('Lokale ændringer gendannet'); return true;
    } catch { return false; }
  }
  function categories() {
    return [...new Set([...state.da.map(q => q.kategori), ...Object.keys(CATEGORIES)])].filter(Boolean).sort((a, b) => (CATEGORIES[a] || a).localeCompare(CATEGORIES[b] || b, 'da'));
  }
  function currentItems() { return state.kind === 'questions' ? state.da : state.kind === 'timeline' ? state.timeline : state.quality; }
  function currentItem() { return currentItems().find(item => item.id === state.selectedId) || null; }
  function englishItem(id) { return state.en.find(item => item.id === id) || null; }
  function localizedStatus(status) { return ({ godkendt: 'godkendt (ældre)', kladde: 'kladde (ældre)' })[status] || status; }
  function renderFilters() {
    const category = $('#filter-category'), oldCategory = category.value;
    category.innerHTML = `<option value="">Alle emner</option>${categories().map(key => `<option value="${esc(key)}">${esc(CATEGORIES[key] || key)}</option>`).join('')}`;
    if ([...category.options].some(option => option.value === oldCategory)) category.value = oldCategory;
    const statuses = [...new Set([...(state.kind === 'questions' ? QUESTION_STATUSES : TIMELINE_STATUSES), ...currentItems().map(item => item.status)])];
    const status = $('#filter-status'), oldStatus = status.value;
    status.innerHTML = `<option value="">Alle statuser</option>${statuses.map(value => `<option value="${esc(value)}">${esc(localizedStatus(value))}</option>`).join('')}`;
    if ([...status.options].some(option => option.value === oldStatus)) status.value = oldStatus;
    const type = $('#filter-type');
    type.hidden = state.kind !== 'questions';
    type.innerHTML = `<option value="">Alle typer</option>${Object.entries(TYPE_LABELS).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}`;
    const difficulty = $('#filter-difficulty'), oldDifficulty = difficulty.value;
    difficulty.hidden = state.kind !== 'questions';
    difficulty.innerHTML = `<option value="">Alle sværhedsgrader</option>${[1,2,3,4].map(level => `<option value="${level}">${level} · ${['','Let','Middel','Svær','Ekspert'][level]}</option>`).join('')}`;
    if ([...difficulty.options].some(option => option.value === oldDifficulty)) difficulty.value = oldDifficulty;
  }
  function visibleItems() {
    const query = $('#search').value.trim().toLocaleLowerCase('da');
    const category = $('#filter-category').value, status = $('#filter-status').value, type = $('#filter-type').value, difficulty = $('#filter-difficulty').value;
    const english = new Map(state.en.map(item => [item.id, item]));
    return currentItems().filter(item => {
      if (category && (item.kategori || item.category) !== category) return false;
      if (status && item.status !== status) return false;
      if (type && item.type !== type) return false;
      if (difficulty && Number(item.niveau) !== Number(difficulty)) return false;
      if (!query) return true;
      const text = state.kind === 'questions'
        ? `${item.spoergsmaal} ${item.korrekt} ${(item.forkerte || []).join(' ')} ${english.get(item.id)?.spoergsmaal || ''}`
        : `${item.event} ${item.event_en || ''} ${item.year} ${item.category}`;
      return text.toLocaleLowerCase('da').includes(query);
    });
  }
  function renderList() {
    $('#editor-workspace').hidden = state.kind === 'quality';
    $('#quality-panel').hidden = state.kind !== 'quality';
    $('#quality-import').hidden = state.kind !== 'quality';
    $('#new-item').hidden = state.kind === 'quality';
    $('#export-csv').hidden = state.kind === 'quality';
    if (state.kind === 'quality') { renderQualityQueue(); return; }
    renderFilters();
    const items = visibleItems();
    $('#list-heading').textContent = state.kind === 'questions' ? 'Spørgsmål' : 'Tidslinjekort';
    $('#new-item').textContent = state.kind === 'questions' ? '+ Nyt spørgsmål' : '+ Nyt kort';
    $('#item-count').textContent = `${items.length} af ${currentItems().length}`;
    $('#item-list').innerHTML = items.map(item => {
      const title = state.kind === 'questions' ? item.spoergsmaal : item.event;
      const meta = state.kind === 'questions' ? `${CATEGORIES[item.kategori] || item.kategori} · Niveau ${item.niveau} · ${TYPE_LABELS[item.type] || item.type}` : `${item.year} · ${item.category}`;
      return `<button class="item-row ${item.id === state.selectedId ? 'selected' : ''}" type="button" role="option" aria-selected="${item.id === state.selectedId}" data-id="${esc(item.id)}"><span><strong>${esc(title || 'Uden tekst')}</strong><small>${esc(meta)}</small></span><span class="status-chip ${esc(item.status)}">${esc(localizedStatus(item.status))}</span></button>`;
    }).join('') || '<p class="empty-state">Ingen elementer matcher filtrene.</p>';
    $('#item-list').querySelectorAll('[data-id]').forEach(button => button.addEventListener('click', () => selectItem(button.dataset.id)));
    if (state.selectedId && !items.some(item => item.id === state.selectedId)) $('#form-panel').innerHTML = '<div class="empty-state"><h2>Elementet er filtreret væk</h2><p>Ryd søgningen eller vælg et andet element.</p></div>';
  }
  function selectItem(id) {
    state.selectedId = id; renderList(); renderForm();
  }
  function renderQualityQueue() {
    const filter = $('#quality-filter').value;
    const metricsById = new Map(state.quality.map(row => [row.question_id, row]));
    const all = state.da.map(question => {
      const metrics = metricsById.get(question.id) || null;
      const missing = !String(question.forklaring || '').trim();
      const reports = Number(metrics?.fejlmeldinger) || 0;
      const answered = Number(metrics?.answered) || 0;
      const percentage = metrics?.pct_rigtige === '' || metrics?.pct_rigtige == null ? null : Number(metrics.pct_rigtige);
      const suggested = metrics?.foreslaaet_niveau == null || metrics.foreslaaet_niveau === '' ? null : Number(metrics.foreslaaet_niveau);
      const lowRate = answered >= 30 && Number.isFinite(percentage) && percentage < 25;
      const reviewed = state.reviewed.has(question.id);
      return { question, metrics, missing, reports, answered, percentage, suggested, lowRate, reviewed, signal: missing || reports > 0 || lowRate };
    }).filter(row => {
      if (!row.signal) return false;
      if (filter === 'missing') return row.missing;
      if (filter === 'unreviewed') return !row.reviewed;
      if (filter === 'reviewed') return row.reviewed;
      return true;
    }).sort((a, b) => b.reports - a.reports || Number(b.lowRate) - Number(a.lowRate) || Number(b.missing) - Number(a.missing) || a.question.id.localeCompare(b.question.id));
    const missingCount = state.da.filter(question => !String(question.forklaring || '').trim()).length;
    const reportsCount = state.quality.reduce((sum, row) => sum + (Number(row.fejlmeldinger) || 0), 0);
    $('#quality-summary').textContent = `${all.length} vist · ${missingCount} uden forklaring · ${reportsCount} fejlmeldinger i importeret statistik`;
    $('#quality-list').innerHTML = all.map(({ question, metrics, missing, reports, answered, percentage, suggested, lowRate, reviewed }) => {
      const levelProposal = answered >= 30 && Number.isInteger(suggested) ? `Niveau ${question.niveau} · forslag ${suggested}` : '';
      const flags = [reports ? `${reports} fejlmeldinger` : '', lowRate ? `${percentage}% rigtige ved ${answered} svar` : '', levelProposal, missing ? 'Mangler forklaring' : '', !metrics ? 'Ingen statistik importeret' : ''].filter(Boolean);
      return `<article class="quality-card ${missing ? 'quality-missing' : ''}" data-id="${esc(question.id)}"><div><h2>${esc(question.spoergsmaal)}</h2><p>${esc(CATEGORIES[question.kategori] || question.kategori)} · ${esc(question.id)} · niveau ${esc(question.niveau)}</p><div class="quality-metrics">${flags.map(flag => `<span class="${flag === 'Mangler forklaring' ? 'quality-flag' : ''}">${esc(flag)}</span>`).join('')}</div></div><div class="quality-actions"><button type="button" class="button" data-qaction="edit" data-id="${esc(question.id)}">Ret</button><button type="button" class="button delete-button" data-qaction="archive" data-id="${esc(question.id)}">Arkivér</button><button type="button" class="button" data-qaction="review" data-id="${esc(question.id)}">${reviewed ? 'Markér ugennemgået' : 'Markér gennemgået'}</button></div></article>`;
    }).join('') || '<p class="quality-empty">Ingen spørgsmål matcher køen. Importér en CSV fra question_quality, eller vælg et andet filter.</p>';
    $('#quality-list').querySelectorAll('[data-qaction]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.id, action = button.dataset.qaction;
      if (action === 'edit') {
        state.kind = 'questions'; state.selectedId = id;
        document.querySelectorAll('.dataset-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.kind === 'questions'));
        renderList(); renderForm(); $('#form-panel').scrollIntoView({ block: 'start' });
      } else if (action === 'archive') {
        const question = state.da.find(item => item.id === id), translated = state.en.find(item => item.id === id);
        if (question) question.status = 'retired'; if (translated) translated.status = 'retired';
        state.reviewed.add(id); saveDraft(); renderQualityQueue(); toast('Spørgsmålet er arkiveret i den lokale kladde.');
      } else {
        if (state.reviewed.has(id)) state.reviewed.delete(id); else state.reviewed.add(id);
        saveDraft(); renderQualityQueue();
      }
    }));
  }
  function statusOptions(status, values) {
    return values.map(value => `<option value="${esc(value)}" ${value === status ? 'selected' : ''}>${esc(localizedStatus(value))}</option>`).join('');
  }
  function renderQuestionForm(question) {
    const english = englishItem(question.id) || {};
    const wrong = Array.isArray(question.forkerte) ? question.forkerte : [];
    const wrongEn = Array.isArray(english.forkerte) ? english.forkerte : [];
    const multiple = question.type === 'mc';
    const metric = state.quality.find(row => row.question_id === question.id);
    const answered = Number(metric?.answered) || 0;
    const suggested = metric?.foreslaaet_niveau == null || metric.foreslaaet_niveau === '' ? null : Number(metric.foreslaaet_niveau);
    const suggestion = answered >= 30 && Number.isInteger(suggested) && suggested >= 1 && suggested <= 4
      ? `<aside class="difficulty-suggestion"><div><strong>Forslag til sværhedsgrad</strong><p>Nuværende: niveau ${esc(question.niveau)} · foreslået: niveau ${suggested} · ${answered} besvarelser</p></div>${Number(question.niveau) !== suggested ? '<button type="button" class="button primary" id="apply-suggested-level">Anvend forslag</button>' : '<span class="suggestion-applied">Niveauet er allerede anvendt</span>'}</aside>`
      : '';
    const canConvertToTimeline = /^\d{4}$/.test(question.korrekt) && Number(question.korrekt) >= 1000 && Number(question.korrekt) <= new Date().getFullYear();
    return `<div class="form-title"><div><h2>${esc(question.spoergsmaal || 'Nyt spørgsmål')}</h2><p>ID: ${esc(question.id)} · ${english.id ? 'Dansk og engelsk version' : 'Engelsk version mangler'}</p></div><div class="form-actions"><button class="button primary" type="button" id="save-item">Gem lokalt</button>${canConvertToTimeline ? '<button class="button" type="button" id="convert-timeline">Opret tidslinjekort</button>' : ''}<button class="button delete-button" type="button" id="delete-item">Slet</button></div></div>
      <div class="validation-errors" id="validation-errors" role="alert"></div>
      ${suggestion}
      <form id="item-form" class="form-grid">
        <div class="field"><label for="category">Emne</label><select id="category" name="kategori">${categories().map(key => `<option value="${esc(key)}" ${question.kategori === key ? 'selected' : ''}>${esc(CATEGORIES[key] || key)}</option>`).join('')}</select></div>
        <div class="field"><label for="difficulty">Sværhedsgrad</label><select id="difficulty" name="niveau">${[1,2,3,4].map(level => `<option value="${level}" ${Number(question.niveau) === level ? 'selected' : ''}>${level} · ${['','Let','Middel','Svær','Ekspert'][level]}</option>`).join('')}</select></div>
        <div class="field"><label for="question-type">Type</label><select id="question-type" name="type">${Object.entries(TYPE_LABELS).map(([key,label]) => `<option value="${key}" ${question.type === key ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
        <div class="field"><label for="status">Status</label><select id="status" name="status">${statusOptions(question.status || 'draft', QUESTION_STATUSES)}</select></div>
        <div class="field full"><label for="question-da">Spørgsmål · dansk</label><textarea id="question-da" class="long" name="spoergsmaal" required>${esc(question.spoergsmaal)}</textarea></div>
        <div class="field full"><label for="question-en">Question · English</label><textarea id="question-en" class="long" name="spoergsmaal_en">${esc(english.spoergsmaal)}</textarea></div>
        <div class="form-divider">Svar</div>
        <div class="field"><label for="correct-da">Rigtigt svar · dansk</label><input id="correct-da" name="korrekt" value="${esc(question.korrekt)}" required></div>
        <div class="field"><label for="correct-en">Correct answer · English</label><input id="correct-en" name="korrekt_en" value="${esc(english.korrekt)}"></div>
        ${[0,1,2].map(index => `<div class="field wrong-field" ${multiple ? '' : 'hidden'}><label for="wrong-da-${index}">Forkert svar ${index + 1} · dansk</label><input id="wrong-da-${index}" name="forkert_${index}" value="${esc(wrong[index] || '')}" ${multiple ? 'required' : ''}></div><div class="field wrong-field" ${multiple ? '' : 'hidden'}><label for="wrong-en-${index}">Wrong answer ${index + 1} · English</label><input id="wrong-en-${index}" name="forkert_en_${index}" value="${esc(wrongEn[index] || '')}" ${multiple ? 'required' : ''}></div>`).join('')}
        <div class="field full"><label for="explanation-da">Forklaring · dansk</label><textarea id="explanation-da" name="forklaring">${esc(question.forklaring)}</textarea></div>
        <div class="field full"><label for="explanation-en">Explanation · English</label><textarea id="explanation-en" name="forklaring_en">${esc(english.forklaring)}</textarea></div>
        <div class="field"><label for="source">Kilde-URL</label><input id="source" name="source" type="url" value="${esc(question.source)}" placeholder="https://…"><small class="source-hint">Påkrævet, når spørgsmålet sættes til live.</small></div>
        <div class="field"><label for="tags">Tags</label><input id="tags" name="tags" value="${esc(Array.isArray(question.tags) ? question.tags.join(', ') : '')}" placeholder="fx jul, em2028"><small class="source-hint">Adskil tags med komma.</small></div>
      </form>`;
  }
  function renderTimelineForm(card) {
    return `<div class="form-title"><div><h2>${esc(card.event || 'Nyt tidslinjekort')}</h2><p>ID: ${esc(card.id)} · status: ${esc(card.status)}</p></div><div class="form-actions"><button class="button primary" type="button" id="save-item">Gem lokalt</button><button class="button delete-button" type="button" id="delete-item">Slet</button></div></div>
      <div class="validation-errors" id="validation-errors" role="alert"></div>
      <form id="item-form" class="form-grid">
        <div class="field full"><label for="event">Begivenhed · dansk</label><textarea id="event" class="long" name="event" required>${esc(card.event)}</textarea></div>
        <div class="field full"><label for="event-en">Event · English</label><textarea id="event-en" name="event_en">${esc(card.event_en)}</textarea></div>
        <div class="field"><label for="year">År</label><input id="year" name="year" type="number" min="1000" max="${new Date().getFullYear()}" value="${esc(card.year)}" required></div>
        <div class="field"><label for="category">Kategori</label><input id="category" name="category" value="${esc(card.category)}" required></div>
        <div class="field"><label for="month">Måned</label><input id="month" name="month" type="number" min="1" max="12" value="${esc(card.month ?? '')}"></div>
        <div class="field"><label for="day">Dag</label><input id="day" name="day" type="number" min="1" max="31" value="${esc(card.day ?? '')}"></div>
        <div class="field"><label for="region">Region</label><select id="region" name="region"><option value="dk" ${card.region === 'dk' ? 'selected' : ''}>Danmark (dk)</option><option value="world" ${card.region === 'world' ? 'selected' : ''}>Verden (world)</option></select></div>
        <div class="field"><label for="difficulty">Sværhedsgrad</label><select id="difficulty" name="difficulty">${[1,2,3,4].map(level => `<option value="${level}" ${Number(card.difficulty) === level ? 'selected' : ''}>${level} · ${['','Let','Middel','Svær','Ekspert'][level]}</option>`).join('')}</select></div>
        <div class="field"><label for="status">Status</label><select id="status" name="status">${statusOptions(card.status || 'draft', TIMELINE_STATUSES)}</select></div>
        <div class="field"><label><input name="is_anchor" type="checkbox" ${card.is_anchor ? 'checked' : ''}> Startkort</label></div>
        <div class="field full"><label for="explanation">Forklaring · dansk</label><textarea id="explanation" name="explanation">${esc(card.explanation)}</textarea></div>
        <div class="field full"><label for="explanation-en">Explanation · English</label><textarea id="explanation-en" name="explanation_en">${esc(card.explanation_en)}</textarea></div>
        <div class="field full"><label for="source-url">Kilde-URL</label><input id="source-url" name="source_url" type="url" value="${esc(card.source_url)}" placeholder="https://…"><small class="source-hint">Påkrævet, før kortet kan sættes til live.</small></div>
      </form>`;
  }
  function renderForm() {
    if (state.kind === 'quality') { $('#form-panel').innerHTML = ''; return; }
    const item = currentItem();
    if (!item) { $('#form-panel').innerHTML = '<div class="empty-state"><span aria-hidden="true">✎</span><h2>Vælg et element</h2><p>Redigér indhold her. Ændringer gemmes kun lokalt, indtil du eksporterer.</p></div>'; return; }
    $('#form-panel').innerHTML = state.kind === 'questions' ? renderQuestionForm(item) : renderTimelineForm(item);
    $('#save-item').addEventListener('click', saveItem);
    $('#delete-item').addEventListener('click', deleteItem);
    $('#convert-timeline')?.addEventListener('click', createTimelineFromQuestion);
    $('#apply-suggested-level')?.addEventListener('click', applySuggestedLevel);
    $('#question-type')?.addEventListener('change', event => {
      const multiple = event.target.value === 'mc';
      document.querySelectorAll('.wrong-field').forEach(field => { field.hidden = !multiple; field.querySelector('input').required = multiple; });
    });
  }
  function applySuggestedLevel() {
    const question = currentItem();
    const metric = question && state.quality.find(row => row.question_id === question.id);
    const suggested = Number(metric?.foreslaaet_niveau);
    if (!question || Number(metric?.answered) < 30 || !Number.isInteger(suggested) || suggested < 1 || suggested > 4) return;
    question.niveau = suggested;
    const translated = englishItem(question.id);
    if (translated) translated.niveau = suggested;
    saveDraft(); renderList(); renderForm();
    toast(`Niveau ${suggested} er anvendt i den lokale kladde.`);
  }
  function createTimelineFromQuestion() {
    const question = currentItem();
    if (!question || !/^\d{4}$/.test(question.korrekt)) return;
    const id = `tl-${String(Math.max(0, ...state.timeline.map(card => Number(card.id.match(/^tl-(\d+)$/)?.[1]) || 0)) + 1).padStart(4, '0')}`;
    const card = { id, event: '', event_en: '', year: Number(question.korrekt), month: null, day: null, category: CATEGORIES[question.kategori] || 'Historie', region: 'dk', difficulty: Number(question.niveau) || 1, explanation: question.forklaring || '', explanation_en: '', source_url: '', is_anchor: false, status: 'draft' };
    state.timeline.push(card); state.kind = 'timeline'; state.selectedId = id; saveDraft();
    document.querySelectorAll('.dataset-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.kind === 'timeline'));
    renderList(); renderForm(); $('#form-panel').scrollIntoView({ block: 'start' });
    toast('Udkast oprettet: omskriv begivenheden til en entydig hændelse og tilføj en kilde før live.');
  }
  function questionErrors(question, english) {
    const errors = [];
    if (!question.spoergsmaal.trim()) errors.push('Spørgsmålsteksten på dansk mangler.');
    if (!question.korrekt.trim()) errors.push('Det rigtige svar på dansk mangler.');
    if (!Object.hasOwn(CATEGORIES, question.kategori)) errors.push('Vælg et gyldigt emne.');
    if (!Number.isInteger(Number(question.niveau)) || Number(question.niveau) < 1 || Number(question.niveau) > 4) errors.push('Sværhedsgrad skal være et helt tal fra 1 til 4.');
    if (!['mc','sandt_falsk','fri'].includes(question.type)) errors.push('Vælg en gyldig spørgsmålstype.');
    if (state.da.some(record => record.id !== question.id && normalizeText(record.spoergsmaal) === normalizeText(question.spoergsmaal))) errors.push('Der findes allerede et spørgsmål med denne tekst (efter normalisering af store bogstaver, mellemrum og accenter).');
    if (question.type === 'mc') {
      if (question.forkerte.length !== 3 || question.forkerte.some(answer => !answer.trim())) errors.push('Et spørgsmål med flere svar skal have præcis tre forkerte svar.');
      if (new Set([question.korrekt, ...question.forkerte].map(normalizeText)).size !== 4) errors.push('Alle fire danske svar skal være forskellige.');
      if (english.spoergsmaal.trim() && (!english.korrekt.trim() || english.forkerte.length !== 3 || english.forkerte.some(answer => !answer.trim()))) errors.push('Den engelske version skal have ét rigtigt svar og tre forkerte svar.');
      if (english.spoergsmaal.trim() && new Set([english.korrekt, ...english.forkerte].map(normalizeText)).size !== 4) errors.push('Alle fire engelske svar skal være forskellige.');
    }
    if (question.status === 'live' && (!english.spoergsmaal.trim() || !english.korrekt.trim() || !english.forklaring.trim())) errors.push('Udfyld også den engelske tekst, det rigtige svar og forklaringen, før spørgsmålet sættes til live.');
    if (question.status === 'live' && question.type === 'mc' && (english.forkerte.length !== 3 || new Set([english.korrekt, ...english.forkerte].map(normalizeText)).size !== 4)) errors.push('Alle fire engelske svar skal være udfyldt og forskellige.');
    if (question.status === 'live' && !isValidSource(question.source)) errors.push('Tilføj en gyldig HTTP- eller HTTPS-kilde, før spørgsmålet sættes til live.');
    if (question.status === 'live' && !question.forklaring.trim()) errors.push('Tilføj en forklaring, før spørgsmålet sættes til live.');
    return errors;
  }
  function isValidSource(value) {
    try { return ['http:', 'https:'].includes(new URL(String(value || '').trim()).protocol); }
    catch { return false; }
  }
  function timelineErrors(card) {
    const errors = [];
    if (!card.event.trim()) errors.push('Begivenhedsteksten mangler.');
    if (!Number.isInteger(card.year) || card.year < 1000 || card.year > new Date().getFullYear()) errors.push(`Årstallet skal være mellem 1000 og ${new Date().getFullYear()}.`);
    if (Number.isInteger(card.year) && new RegExp(`(^|\\D)${card.year}(?!\\d)`).test(card.event)) errors.push('Skriv ikke årstallet i begivenhedsteksten; det skal først afsløres efter gættet.');
    if (state.timeline.some(record => record.id !== card.id && normalizeText(record.event) === normalizeText(card.event))) errors.push('Der findes allerede et tidslinjekort med denne begivenhedstekst.');
    if (!card.category.trim()) errors.push('Kategori mangler.');
    if (!['dk','world'].includes(card.region)) errors.push('Region skal være Danmark (dk) eller verden (world).');
    if (!Number.isInteger(card.difficulty) || card.difficulty < 1 || card.difficulty > 4) errors.push('Sværhedsgrad skal være et helt tal fra 1 til 4.');
    if (card.month != null && (!Number.isInteger(card.month) || card.month < 1 || card.month > 12)) errors.push('Måneden skal være mellem 1 og 12.');
    if (card.day != null && (!Number.isInteger(card.day) || card.day < 1 || card.day > 31)) errors.push('Dagen skal være mellem 1 og 31.');
    if (card.day != null && card.month != null && !errors.some(error => error.startsWith('Måneden'))) {
      const validDate = card.day <= new Date(card.year, card.month, 0).getDate();
      if (!validDate) errors.push('Datoen findes ikke i den valgte måned.');
    }
    if (card.status === 'live' && !isValidSource(card.source_url)) errors.push('Tilføj en gyldig HTTP- eller HTTPS-kilde, før kortet sættes til live.');
    return errors;
  }
  function saveItem() {
    const form = $('#item-form'), values = new FormData(form), item = currentItem();
    if (!item) return;
    let errors = [];
    if (state.kind === 'questions') {
      const english = englishItem(item.id) || { ...item, spoergsmaal: '', korrekt: '', forkerte: ['', '', ''], forklaring: '' };
      const question = { ...item, kategori: values.get('kategori'), niveau: Number(values.get('niveau')), type: values.get('type'), status: values.get('status'), spoergsmaal: values.get('spoergsmaal').trim(), korrekt: values.get('korrekt').trim(), forkerte: values.get('type') === 'mc' ? [0,1,2].map(i => String(values.get(`forkert_${i}`) || '').trim()) : [], forklaring: String(values.get('forklaring') || '').trim(), source: String(values.get('source') || '').trim(), tags: String(values.get('tags') || '').split(',').map(tag => tag.trim()).filter(Boolean) };
      const translated = { ...english, id: item.id, kategori: question.kategori, niveau: question.niveau, type: question.type, status: question.status, spoergsmaal: String(values.get('spoergsmaal_en') || '').trim(), korrekt: String(values.get('korrekt_en') || '').trim(), forkerte: question.type === 'mc' ? [0,1,2].map(i => String(values.get(`forkert_en_${i}`) || '').trim()) : [], forklaring: String(values.get('forklaring_en') || '').trim(), source: question.source, tags: [...question.tags] };
      errors = questionErrors(question, translated);
      if (!errors.length) {
        Object.assign(item, question);
        const enIndex = state.en.findIndex(record => record.id === item.id);
        if (enIndex < 0) state.en.push(translated); else state.en[enIndex] = translated;
      }
    } else {
      const card = { ...item, event: String(values.get('event') || '').trim(), event_en: String(values.get('event_en') || '').trim(), year: Number(values.get('year')), month: values.get('month') === '' ? null : Number(values.get('month')), day: values.get('day') === '' ? null : Number(values.get('day')), category: String(values.get('category') || '').trim(), region: values.get('region'), difficulty: Number(values.get('difficulty')), status: values.get('status'), is_anchor: values.has('is_anchor'), explanation: String(values.get('explanation') || '').trim(), explanation_en: String(values.get('explanation_en') || '').trim(), source_url: String(values.get('source_url') || '').trim() };
      errors = timelineErrors(card);
      if (!errors.length) Object.assign(item, card);
    }
    if (errors.length) { $('#validation-errors').innerHTML = `<ul>${errors.map(error => `<li>${esc(error)}</li>`).join('')}</ul>`; return; }
    saveDraft(); renderList(); renderForm(); toast('Ændringer gemt lokalt. Eksportér JSON, når du er klar.');
  }
  function newQuestionId(category) {
    const prefix = QUESTION_PREFIXES[category] || 'qst';
    const numbers = state.da.filter(item => item.id.startsWith(`${prefix}-`)).map(item => Number(item.id.slice(prefix.length + 1))).filter(Number.isFinite);
    return `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(4, '0')}`;
  }
  function addItem() {
    if (state.kind === 'questions') {
      const category = categories()[0] || 'historie', id = newQuestionId(category);
      const question = { id, kategori: category, niveau: 1, type: 'mc', status: 'draft', spoergsmaal: '', korrekt: '', forkerte: ['', '', ''], forklaring: '', source: '', tags: [] };
      state.da.push(question); state.en.push({ ...question, spoergsmaal: '', korrekt: '', forkerte: ['', '', ''], forklaring: '' });
      state.selectedId = id;
    } else {
      const id = `tl-${String(Math.max(0, ...state.timeline.map(card => Number(card.id.match(/^tl-(\d+)$/)?.[1]) || 0)) + 1).padStart(4, '0')}`;
      state.timeline.push({ id, event: '', event_en: '', year: new Date().getFullYear(), month: null, day: null, category: 'Historie', region: 'dk', difficulty: 1, explanation: '', explanation_en: '', source_url: '', is_anchor: false, status: 'draft' });
      state.selectedId = id;
    }
    saveDraft(); renderList(); renderForm(); $('#form-panel').scrollIntoView({ block: 'start' });
  }
  function deleteItem() {
    const item = currentItem(); if (!item || !confirm(`Slet ${item.id} fra den lokale kladde?`)) return;
    if (state.kind === 'questions') { state.da = state.da.filter(record => record.id !== item.id); state.en = state.en.filter(record => record.id !== item.id); }
    else state.timeline = state.timeline.filter(record => record.id !== item.id);
    state.selectedId = null; saveDraft(); renderList(); renderForm(); toast('Elementet er fjernet fra den lokale kladde.');
  }
  function download(name, content) {
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(content, null, 2)}\n`], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function exportData(kind) {
    if (kind === 'da' || kind === 'all') download('questions.json', state.da);
    if (kind === 'en' || kind === 'all') download('questions.en.json', state.en);
    if (kind === 'timeline' || kind === 'all') download('timeline.json', state.timeline);
    toast(kind === 'all' ? 'Tre JSON-filer er sendt til browserens overførsler.' : 'JSON-filen er sendt til browserens overførsler.');
  }
  const QUESTION_CSV_FIELDS = ['id','type','text','option_a','option_b','option_c','option_d','correct','category','difficulty','explanation','source','tags','status','text_en','option_a_en','option_b_en','option_c_en','option_d_en','correct_en','explanation_en'];
  const TIMELINE_CSV_FIELDS = ['id','event','event_en','year','month','day','category','region','difficulty','is_anchor','explanation','explanation_en','source_url','status'];
  const normalizeText = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('da').replace(/\s+/g, ' ').trim();
  function categoryKey(value) {
    const normalized = normalizeText(value).replace(/[\s-]+/g, '_');
    const aliases = { sprog_og_kultur: 'sprog_kultur', mad_og_drikke: 'mad_drikke' };
    return aliases[normalized] || Object.keys(CATEGORIES).find(key => normalizeText(key) === normalized || normalizeText(CATEGORIES[key]).replace(/[\s-]+/g, '_') === normalized) || '';
  }
  function nextQuestionId(category, reserved) {
    const prefix = QUESTION_PREFIXES[category] || 'bla';
    let index = Math.max(0, ...state.da.filter(item => item.id.startsWith(`${prefix}-`)).map(item => Number(item.id.slice(prefix.length + 1)) || 0));
    let id;
    do { id = `${prefix}-${String(++index).padStart(4, '0')}`; } while (state.da.some(item => item.id === id) || reserved.has(id));
    reserved.add(id); return id;
  }
  function nextTimelineId(reserved) {
    let index = Math.max(0, ...state.timeline.map(item => Number(item.id.match(/^tl-(\d+)$/)?.[1]) || 0));
    let id;
    do { id = `tl-${String(++index).padStart(4, '0')}`; } while (state.timeline.some(item => item.id === id) || reserved.has(id));
    reserved.add(id); return id;
  }
  function csvRecord(row, kind, reservedIds, seenText) {
    const value = key => String(row.values[key] ?? '').trim();
    const errors = [];
    if (row.columnCount !== row.expectedColumns) errors.push('Antallet af felter passer ikke til overskrifterne. Kontrollér separator og citationstegn.');
    if (kind === 'questions') {
      const title = value('text'), category = categoryKey(value('category'));
      let type = value('type').toLocaleLowerCase('da');
      if (type === 'year') type = 'fri';
      if (!['mc','fri','sandt_falsk'].includes(type)) errors.push('Type skal være mc, year/fri eller sandt_falsk.');
      if (!title) errors.push('Spørgsmålsteksten mangler.');
      if (!category) errors.push('Emnet genkendes ikke. Brug et af appens ni emner.');
      const correct = value('correct');
      if (!correct) errors.push('Det rigtige svar mangler.');
      const wrong = ['option_a','option_b','option_c','option_d'].filter(key => value(key)).map(key => value(key)).filter(option => option !== correct);
      if (type === 'mc') {
        const options = ['option_a','option_b','option_c','option_d'].map(value);
        if (options.some(option => !option)) errors.push('Flere svar kræver fire udfyldte svarmuligheder.');
        if (!options.includes(correct)) errors.push('Det rigtige svar skal være en af de fire svarmuligheder.');
        if (new Set(options.map(normalizeText)).size !== 4) errors.push('De fire svarmuligheder skal være forskellige.');
      }
      const difficulty = Number(value('difficulty'));
      if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 4) errors.push('Sværhedsgrad skal være et helt tal fra 1 til 4.');
      const status = value('status') || 'draft';
      if (!QUESTION_STATUSES.includes(status)) errors.push('Status skal være draft, review, live eller retired.');
      if (status === 'live' && !isValidSource(value('source'))) errors.push('Et live-spørgsmål kræver en gyldig HTTP- eller HTTPS-kilde.');
      if (status === 'live' && (!value('explanation') || !value('text_en') || !value('correct_en') || !value('explanation_en'))) errors.push('Et live-spørgsmål kræver forklaring og dansk/engelsk spørgsmål og svar.');
      const duplicateKey = normalizeText(title);
      if (duplicateKey && seenText.has(duplicateKey)) errors.push('Spørgsmålsteksten findes allerede i denne CSV.');
      if (duplicateKey) seenText.add(duplicateKey);
      const existing = state.da.find(item => (value('id') && item.id === value('id')) || normalizeText(item.spoergsmaal) === duplicateKey);
      if (state.da.filter(item => normalizeText(item.spoergsmaal) === duplicateKey).length > (existing ? 1 : 0)) errors.push('Spørgsmålsteksten findes flere gange i den eksisterende bank. Ret dubletterne først.');
      const id = existing?.id || value('id') || nextQuestionId(category || 'blandet', reservedIds);
      if (value('id') && !existing && state.da.some(item => item.id === value('id'))) errors.push(`ID'et ${value('id')} er allerede brugt.`);
      if (!/^[a-z]{3}-\d{4}$/.test(id)) errors.push('ID skal have formatet emn-0001.');
      const answers = type === 'mc' ? ['option_a','option_b','option_c','option_d'].map(value).filter(option => option && option !== correct) : [];
      const record = { id, kategori: category, niveau: difficulty, type, status, spoergsmaal: title, korrekt: correct, forkerte: answers, forklaring: value('explanation'), source: value('source'), tags: value('tags').split(',').map(tag => tag.trim()).filter(Boolean) };
      const translation = { ...(state.en.find(item => item.id === id) || {}), id, kategori: category, niveau: difficulty, type, status,
        spoergsmaal: value('text_en') || (state.en.find(item => item.id === id)?.spoergsmaal || ''),
        korrekt: value('correct_en') || (state.en.find(item => item.id === id)?.korrekt || ''),
        forkerte: type === 'mc' ? ['option_a_en','option_b_en','option_c_en','option_d_en'].map(value).filter(option => option && option !== value('correct_en')) : [],
        forklaring: value('explanation_en') || (state.en.find(item => item.id === id)?.forklaring || ''), source: value('source'), tags: record.tags };
      if (type === 'mc' && value('text_en') && translation.forkerte.length !== 3) errors.push('Udfyld fire engelske svarmuligheder, når den engelske tekst er med.');
      return { row: row.line, kind, action: existing ? 'Opdateres' : 'Ny', record, translation, error: [...new Set(errors)].join(' ') };
    }
    if (kind === 'quality') {
      const id = value('question_id'), answered = Number(value('answered')), correct = Number(value('correct'));
      const percentage = value('pct_rigtige') === '' ? null : Number(value('pct_rigtige'));
      const suggested = value('foreslaaet_niveau') === '' ? null : Number(value('foreslaaet_niveau'));
      const reports = Number(value('fejlmeldinger'));
      if (!id) errors.push('Spørgsmåls-id mangler.');
      if (!state.da.some(question => question.id === id)) errors.push(`Spørgsmålet ${id || '(tomt id)'} findes ikke i den danske bank.`);
      if (!Number.isInteger(answered) || answered < 0) errors.push('Antal svar skal være et helt tal på mindst 0.');
      if (!Number.isInteger(correct) || correct < 0 || correct > answered) errors.push('Antal rigtige skal være fra 0 til antal svar.');
      if (percentage != null && (!Number.isFinite(percentage) || percentage < 0 || percentage > 100)) errors.push('Svarprocent skal være fra 0 til 100 eller tom.');
      if (suggested != null && (!Number.isInteger(suggested) || suggested < 1 || suggested > 4)) errors.push('Foreslået niveau skal være 1–4 eller tom.');
      if (!Number.isInteger(reports) || reports < 0) errors.push('Antal fejlmeldinger skal være et helt tal på mindst 0.');
      if (seenText.has(id)) errors.push('Spørgsmåls-id findes flere gange i denne statistik-CSV.');
      seenText.add(id);
      const record = { question_id: id, answered, correct, pct_rigtige: percentage, foreslaaet_niveau: suggested, fejlmeldinger: reports, updated_at: value('updated_at') };
      return { row: row.line, kind, action: 'Opdateres', record, error: [...new Set(errors)].join(' ') };
    }
    const event = value('event'), year = Number(value('year')), category = value('category'), difficulty = Number(value('difficulty'));
    if (!event) errors.push('Begivenhedsteksten mangler.');
    if (!Number.isInteger(year) || year < 1000 || year > new Date().getFullYear()) errors.push(`Årstallet skal være mellem 1000 og ${new Date().getFullYear()}.`);
    if (Number.isInteger(year) && new RegExp(`(^|\\D)${year}(?!\\d)`).test(event)) errors.push('Årstallet må ikke stå i begivenhedsteksten.');
    if (!category) errors.push('Kategori mangler.');
    if (!['dk','world'].includes(value('region'))) errors.push('Region skal være dk eller world.');
    if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 4) errors.push('Sværhedsgrad skal være et helt tal fra 1 til 4.');
    const month = value('month') ? Number(value('month')) : null, day = value('day') ? Number(value('day')) : null;
    if (month != null && (!Number.isInteger(month) || month < 1 || month > 12)) errors.push('Måned skal være fra 1 til 12 eller tom.');
    if (day != null && (!Number.isInteger(day) || day < 1 || day > 31)) errors.push('Dag skal være fra 1 til 31 eller tom.');
    const status = value('status') || 'draft';
    if (!TIMELINE_STATUSES.includes(status)) errors.push('Status skal være draft, review, live eller retired.');
    if (status === 'live' && !isValidSource(value('source_url'))) errors.push('Et live-kort kræver en gyldig HTTP- eller HTTPS-kilde-URL.');
    const duplicateKey = normalizeText(event);
    if (duplicateKey && seenText.has(duplicateKey)) errors.push('Begivenheden findes allerede i denne CSV.');
    if (duplicateKey) seenText.add(duplicateKey);
    const existing = state.timeline.find(item => (value('id') && item.id === value('id')) || normalizeText(item.event) === duplicateKey);
    if (state.timeline.filter(item => normalizeText(item.event) === duplicateKey).length > (existing ? 1 : 0)) errors.push('Begivenheden findes flere gange blandt de eksisterende kort. Ret dubletterne først.');
    const id = existing?.id || value('id') || nextTimelineId(reservedIds);
    if (!/^tl-[a-z0-9-]+$/.test(id)) errors.push('ID skal starte med tl-.');
    const anchor = value('is_anchor').toLocaleLowerCase('da');
    if (anchor && !['true','false','1','0','ja','nej'].includes(anchor)) errors.push('Startkort skal være true/false, 1/0 eller ja/nej.');
    if (month != null && day != null && Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12 && day > new Date(year, month, 0).getDate()) errors.push('Datoen findes ikke i den valgte måned.');
    const record = { id, event, event_en: value('event_en'), year, month, day, category, region: value('region'), difficulty, is_anchor: ['true','1','ja'].includes(anchor), explanation: value('explanation'), explanation_en: value('explanation_en'), source_url: value('source_url'), status };
    return { row: row.line, kind, action: existing ? 'Opdateres' : 'Ny', record, error: [...new Set(errors)].join(' ') };
  }
  function prepareCsv(text) {
    const parsed = window.QJCSV.parse(text);
    const headers = parsed.headers;
    const kind = headers.includes('question_id') && headers.includes('foreslaaet_niveau') ? 'quality' : headers.includes('event') && headers.includes('year') ? 'timeline' : headers.includes('text') && headers.includes('correct') ? 'questions' : '';
    if (!kind) throw new Error('Kolonneoverskrifterne ligner hverken spørgsmålsskabelonen, tidslinjeskabelonen eller question_quality-CSV.');
    const required = kind === 'quality' ? ['question_id','answered','correct','pct_rigtige','foreslaaet_niveau','fejlmeldinger','updated_at'] : kind === 'timeline' ? ['event','year','category','region','difficulty','status'] : ['type','text','correct','category','difficulty','explanation','status'];
    const missing = required.filter(header => !headers.includes(header));
    if (missing.length) throw new Error(`Disse kolonner mangler: ${missing.join(', ')}.`);
    const reserved = new Set(), seen = new Set();
    const rows = parsed.rows.map(row => csvRecord({ ...row, expectedColumns: parsed.headers.length }, kind, reserved, seen));
    pendingImport = { kind, rows: rows.filter(row => !row.error) };
    const created = rows.filter(row => !row.error && row.action === 'Ny').length;
    const updated = rows.filter(row => !row.error && row.action === 'Opdateres').length;
    const invalid = rows.filter(row => row.error).length;
    $('#csv-summary').textContent = `${created} nye, ${updated} opdateret, ${invalid} med fejl. ${rows.length} rækker i alt.`;
    $('#csv-preview-rows').innerHTML = rows.map(row => `<tr><td>${row.row}</td><td class="${row.error ? 'csv-row-error' : 'csv-row-ready'}">${esc(row.error ? 'Fejl' : row.action)}</td><td>${esc(row.record.spoergsmaal || row.record.event || row.record.question_id)}</td><td class="csv-row-error">${esc(row.error)}</td></tr>`).join('');
    $('#apply-csv').disabled = !pendingImport.rows.length;
    $('#csv-preview').hidden = false; $('#csv-preview').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function applyCsv() {
    if (!pendingImport?.rows.length) return;
    const { kind, rows } = pendingImport;
    if (kind === 'quality') state.quality = rows.map(item => item.record);
    else for (const item of rows) {
      if (kind === 'questions') {
        const index = state.da.findIndex(record => record.id === item.record.id);
        if (index < 0) state.da.push(item.record); else state.da[index] = item.record;
        const enIndex = state.en.findIndex(record => record.id === item.translation.id);
        if (enIndex < 0) state.en.push(item.translation); else state.en[enIndex] = item.translation;
      } else {
        const index = state.timeline.findIndex(record => record.id === item.record.id);
        if (index < 0) state.timeline.push(item.record); else state.timeline[index] = item.record;
      }
    }
    state.kind = kind; state.selectedId = kind === 'quality' ? null : rows[0]?.record.id || null;
    document.querySelectorAll('.dataset-tab').forEach(button => button.classList.toggle('active', button.dataset.kind === kind));
    pendingImport = null; $('#csv-preview').hidden = true; saveDraft(); renderList(); renderForm();
    toast(`${rows.length} gyldige CSV-rækker er lagt i den lokale kladde.`);
  }
  async function importCsvFile(file) {
    if (!file) return;
    try { prepareCsv(await file.text()); }
    catch (error) { pendingImport = null; $('#csv-preview').hidden = true; showNotice(`CSV kunne ikke indlæses: ${error.message}`); }
  }
  function exportCsv() {
    const kind = state.kind;
    const rows = kind === 'questions' ? state.da.map(item => {
      const en = englishItem(item.id) || {};
      const options = [...(item.forkerte || [])]; while (options.length < 3) options.push('');
      const enOptions = [...(en.forkerte || [])]; while (enOptions.length < 3) enOptions.push('');
      return { id: item.id, type: item.type, text: item.spoergsmaal, option_a: item.type === 'mc' ? item.korrekt : '', option_b: options[0], option_c: options[1], option_d: options[2], correct: item.korrekt, category: CATEGORIES[item.kategori] || item.kategori, difficulty: item.niveau, explanation: item.forklaring, source: item.source, tags: (item.tags || []).join(', '), status: item.status,
        text_en: en.spoergsmaal, option_a_en: item.type === 'mc' ? en.korrekt : '', option_b_en: enOptions[0], option_c_en: enOptions[1], option_d_en: enOptions[2], correct_en: en.korrekt, explanation_en: en.forklaring };
    }) : state.timeline;
    const headers = kind === 'questions' ? QUESTION_CSV_FIELDS : TIMELINE_CSV_FIELDS;
    const data = kind === 'timeline' ? rows.map(item => ({ id: item.id, event: item.event, event_en: item.event_en, year: item.year, month: item.month, day: item.day, category: item.category, region: item.region, difficulty: item.difficulty, is_anchor: item.is_anchor, explanation: item.explanation, explanation_en: item.explanation_en, source_url: item.source_url, status: item.status })) : rows;
    const url = URL.createObjectURL(new Blob([window.QJCSV.stringify(headers, data)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = kind === 'questions' ? 'spoergsmaal.csv' : 'tidslinjekort.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('CSV-filen er sendt til browserens overførsler.');
  }
  function switchKind(kind) {
    state.kind = kind; state.selectedId = null;
    document.querySelectorAll('.dataset-tab').forEach(button => button.classList.toggle('active', button.dataset.kind === kind));
    $('#search').value = ''; $('#filter-category').value = ''; $('#filter-status').value = ''; $('#filter-type').value = ''; $('#filter-difficulty').value = '';
    renderList(); renderForm();
  }
  function showNotice(message) { const notice = $('#editor-notice'); notice.textContent = message; notice.hidden = !message; }
  async function init() {
    try {
      [state.da, state.en] = await Promise.all([readJson('questions.json'), readJson('questions.en.json')]);
      try { state.timeline = await readJson('timeline.json'); }
      catch { state.timeline = []; state.timelineMissing = true; }
      if (restoreDraft()) showNotice('Du arbejder videre på lokale ændringer fra denne browser. De originale filer ændres først, når du eksporterer og erstatter dem i repoet.');
      else if (state.timelineMissing) showNotice('timeline.json findes ikke endnu. Du kan oprette kort og hente filen her; F4.1 kan bagefter tilføje de færdige kort.');
      if (!state.draftLoaded) setDraftState('Ingen lokale ændringer');
      renderList(); renderForm();
    } catch (error) {
      showNotice(`${error.message} Åbn editoren via en lokal webserver, fx den samme server som appen.`);
      setDraftState('Indlæsning fejlede');
    }
  }
  $('#search').addEventListener('input', renderList);
  ['filter-category','filter-status','filter-type','filter-difficulty'].forEach(id => $(`#${id}`).addEventListener('change', renderList));
  $('#new-item').addEventListener('click', addItem);
  document.querySelectorAll('.dataset-tab').forEach(button => button.addEventListener('click', () => switchKind(button.dataset.kind)));
  document.querySelectorAll('[data-export]').forEach(button => button.addEventListener('click', () => { exportData(button.dataset.export); $('.export-menu').open = false; }));
  $('#import-csv').addEventListener('click', () => $('#csv-file').click());
  $('#quality-import').addEventListener('click', () => $('#csv-file').click());
  $('#csv-file').addEventListener('change', event => { importCsvFile(event.target.files[0]); event.target.value = ''; });
  $('#apply-csv').addEventListener('click', applyCsv);
  $('#cancel-csv').addEventListener('click', () => { pendingImport = null; $('#csv-preview').hidden = true; });
  $('#export-csv').addEventListener('click', exportCsv);
  $('#quality-filter').addEventListener('change', renderQualityQueue);
  $('#clear-draft').addEventListener('click', () => {
    if (!confirm('Slet de lokale editorændringer og hent JSON-filerne fra repoet igen?')) return;
    localStorage.removeItem(DRAFT_KEY); location.reload();
  });
  init();
})();
