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
  const state = { da: [], en: [], timeline: [], kind: 'questions', selectedId: null, draftLoaded: false, timelineMissing: false };
  let toastTimer = null;

  function toast(message) {
    const node = $('#toast'); node.textContent = message; node.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
  }
  function setDraftState(message = 'Lokalt gemt') { $('#draft-state').textContent = message; }
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ da: state.da, en: state.en, timeline: state.timeline }));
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
      state.draftLoaded = true; setDraftState('Lokale ændringer gendannet'); return true;
    } catch { return false; }
  }
  function categories() {
    return [...new Set([...state.da.map(q => q.kategori), ...Object.keys(CATEGORIES)])].filter(Boolean).sort((a, b) => (CATEGORIES[a] || a).localeCompare(CATEGORIES[b] || b, 'da'));
  }
  function currentItems() { return state.kind === 'questions' ? state.da : state.timeline; }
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
  function statusOptions(status, values) {
    return values.map(value => `<option value="${esc(value)}" ${value === status ? 'selected' : ''}>${esc(localizedStatus(value))}</option>`).join('');
  }
  function renderQuestionForm(question) {
    const english = englishItem(question.id) || {};
    const wrong = Array.isArray(question.forkerte) ? question.forkerte : [];
    const wrongEn = Array.isArray(english.forkerte) ? english.forkerte : [];
    const multiple = question.type === 'mc';
    return `<div class="form-title"><div><h2>${esc(question.spoergsmaal || 'Nyt spørgsmål')}</h2><p>ID: ${esc(question.id)} · ${english.id ? 'Dansk og engelsk version' : 'Engelsk version mangler'}</p></div><div class="form-actions"><button class="button primary" type="button" id="save-item">Gem lokalt</button><button class="button delete-button" type="button" id="delete-item">Slet</button></div></div>
      <div class="validation-errors" id="validation-errors" role="alert"></div>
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
    const item = currentItem();
    if (!item) { $('#form-panel').innerHTML = '<div class="empty-state"><span aria-hidden="true">✎</span><h2>Vælg et element</h2><p>Redigér indhold her. Ændringer gemmes kun lokalt, indtil du eksporterer.</p></div>'; return; }
    $('#form-panel').innerHTML = state.kind === 'questions' ? renderQuestionForm(item) : renderTimelineForm(item);
    $('#save-item').addEventListener('click', saveItem);
    $('#delete-item').addEventListener('click', deleteItem);
    $('#question-type')?.addEventListener('change', event => {
      const multiple = event.target.value === 'mc';
      document.querySelectorAll('.wrong-field').forEach(field => { field.hidden = !multiple; field.querySelector('input').required = multiple; });
    });
  }
  function questionErrors(question, english) {
    const errors = [];
    if (!question.spoergsmaal.trim()) errors.push('Spørgsmålsteksten på dansk mangler.');
    if (!question.korrekt.trim()) errors.push('Det rigtige svar på dansk mangler.');
    if (question.type === 'mc') {
      if (question.forkerte.length !== 3 || question.forkerte.some(answer => !answer.trim())) errors.push('Et spørgsmål med flere svar skal have præcis tre forkerte svar.');
      if (new Set([question.korrekt, ...question.forkerte].map(answer => answer.trim().toLocaleLowerCase('da'))).size !== 4) errors.push('Alle fire danske svar skal være forskellige.');
      if (english.spoergsmaal.trim() && (!english.korrekt.trim() || english.forkerte.length !== 3 || english.forkerte.some(answer => !answer.trim()))) errors.push('Den engelske version skal have ét rigtigt svar og tre forkerte svar.');
    }
    if (question.status === 'live' && (!english.spoergsmaal.trim() || !english.korrekt.trim() || !english.forklaring.trim())) errors.push('Udfyld også den engelske tekst, det rigtige svar og forklaringen, før spørgsmålet sættes til live.');
    if (question.status === 'live' && question.type === 'mc' && new Set([english.korrekt, ...english.forkerte].map(answer => answer.trim().toLocaleLowerCase('en'))).size !== 4) errors.push('Alle fire engelske svar skal være udfyldt og forskellige.');
    if (question.status === 'live' && !question.source.trim()) errors.push('Tilføj en kilde, før spørgsmålet sættes til live.');
    if (question.status === 'live' && !question.forklaring.trim()) errors.push('Tilføj en forklaring, før spørgsmålet sættes til live.');
    return errors;
  }
  function timelineErrors(card) {
    const errors = [];
    if (!card.event.trim()) errors.push('Begivenhedsteksten mangler.');
    if (!Number.isInteger(card.year) || card.year < 1000 || card.year > new Date().getFullYear()) errors.push(`Årstallet skal være mellem 1000 og ${new Date().getFullYear()}.`);
    if (card.month != null && (!Number.isInteger(card.month) || card.month < 1 || card.month > 12)) errors.push('Måneden skal være mellem 1 og 12.');
    if (card.day != null && (!Number.isInteger(card.day) || card.day < 1 || card.day > 31)) errors.push('Dagen skal være mellem 1 og 31.');
    if (card.status === 'live' && !card.source_url.trim()) errors.push('Tilføj en kilde, før kortet sættes til live.');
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
  $('#clear-draft').addEventListener('click', () => {
    if (!confirm('Slet de lokale editorændringer og hent JSON-filerne fra repoet igen?')) return;
    localStorage.removeItem(DRAFT_KEY); location.reload();
  });
  init();
})();
