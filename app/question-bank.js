(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.QuestionBank = api;
})(typeof globalThis !== 'undefined' ? globalThis : null, function () {
  let bankPromise;
  // Sæt til false, hvis GPS Jagten senere ikke længere må bruge CC BY-NC-indhold.
  // Indstillingen afklarer ikke psch.dk's vilkår; de skal undersøges særskilt før betalt brug.
  const BANK_TILLAD_NC = true;
  const labels = { mc: 'Multiple choice', sandt_falsk: 'Sandt/falsk', fri: 'Fri tekst', timeline: 'årstal' };
  const categoryLabels = { historie: 'Historie', geografi: 'Geografi', natur: 'Natur', sport: 'Sport', underholdning: 'Underholdning', videnskab: 'Videnskab', sprog_kultur: 'Sprog & kultur', mad_drikke: 'Mad & drikke', blandet: 'Blandet' };
  const normalize = value => String(value ?? '').trim().toLocaleLowerCase('da-DK').replace(/\s+/g, ' ');
  const questionFor = item => item.kind === 'timeline' ? `Gæt årstallet: ${item.data.event}` : item.data.spoergsmaal;
  const allowedByLicense = (item, allowNC = BANK_TILLAD_NC) => allowNC || item.data?.kilde?.license !== 'CC BY-NC 4.0';
  const load = () => {
    if (!bankPromise) bankPromise = Promise.all([
      fetch('../quiz-jagten/questions.json').then(response => { if (!response.ok) throw new Error('Spørgsmålene kunne ikke hentes.'); return response.json(); }),
      fetch('../quiz-jagten/timeline.json').then(response => { if (!response.ok) throw new Error('Tidslinjekortene kunne ikke hentes.'); return response.json(); }),
    ]).then(([questions, timeline]) => [
      ...questions.filter(item => item.status === 'godkendt' && allowedByLicense({ data: item })).map(data => ({ kind: 'question', id: data.id, data, category: categoryLabels[data.kategori] ?? data.kategori, level: Number(data.niveau), type: data.type, question: data.spoergsmaal })),
      ...timeline.filter(data => data.status === 'live').map(data => ({ kind: 'timeline', id: data.id, data, category: data.category, level: Number(data.difficulty), type: 'timeline', question: questionFor({ kind: 'timeline', data }) })),
    ]).catch(error => { bankPromise = null; throw error; });
    return bankPromise;
  };
  const shuffle = (values, random = Math.random) => {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
    return result;
  };
  const convert = (item, { points = 10, tolerance = 10, random = Math.random } = {}) => {
    const activity = { type: 'mc', question: item.question, points: Number(points) || 0, media_url: null, approval: 'auto', options: null };
    let answerKey;
    if (item.kind === 'timeline') {
      activity.type = 'tal'; activity.question = questionFor(item);
      answerKey = { correct: Number(item.data.year), tolerance: Math.max(0, Number(tolerance) || 0) };
    } else if (item.type === 'mc') {
      const correct = String(item.data.korrekt ?? '');
      const distractors = (item.data.forkerte ?? []).map(String).filter(value => value && normalize(value) !== normalize(correct));
      const unique = [...new Map(distractors.map(value => [normalize(value), value])).values()].slice(0, 3);
      const options = shuffle([correct, ...unique], random);
      if (!correct || options.length !== 4) throw new Error(`Spørgsmålet ${item.id} har ikke fire forskellige svarmuligheder.`);
      activity.options = options; answerKey = { correct, tolerance: null };
    } else if (item.type === 'sandt_falsk') {
      const correct = String(item.data.korrekt ?? '');
      if (!['Sandt', 'Falsk'].includes(correct)) throw new Error(`Spørgsmålet ${item.id} mangler et gyldigt sandt/falsk-facit.`);
      activity.options = ['Sandt', 'Falsk']; answerKey = { correct, tolerance: null };
    } else if (item.type === 'fri') {
      const correct = String(item.data.korrekt ?? '').trim();
      if (!correct) throw new Error(`Spørgsmålet ${item.id} mangler facit.`);
      activity.type = 'tekst'; answerKey = { correct: [correct], tolerance: null };
    } else throw new Error(`Ukendt spørgsmålstype: ${item.type}`);
    return { activity, answerKey, sourceId: item.id, explanation: item.data.forklaring ?? item.data.explanation ?? '' };
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const isUsed = (item, used) => used.some(activity => normalize(activity.question) === normalize(questionFor(item)));
  const typeName = type => ({ mc: 'Multiple choice', sandt_falsk: 'Sandt/falsk', fri: 'Fri tekst', timeline: 'årstal' })[type] ?? type;

  function open({ stopId, stopName, stops, defaultPoints = 10, onAdd, onFill }) {
    return load().then(items => new Promise(resolve => {
      const usedActivities = stops.flatMap(stop => stop.activities ?? []);
      const available = items.map(item => ({ ...item, used: isUsed(item, usedActivities) }));
      const dialog = document.createElement('dialog'); dialog.className = 'bank-import-dialog';
      dialog.setAttribute('aria-labelledby', 'bank-import-title');
      dialog.innerHTML = `<header class="bank-import-top"><div><h2 id="bank-import-title">Hent fra spørgsmålsbanken</h2><p>Vælg spørgsmål til ${esc(stopName)}. ${items.length} live-spørgsmål og tidslinjekort.</p></div><button type="button" class="bank-import-close" aria-label="Luk">×</button></header>
        <section class="bank-import-filters" aria-label="Filtre"><label>Søg<input type="search" data-bank-search placeholder="Søg i spørgsmål" autocomplete="off"></label><label>Emne<select data-bank-category><option value="">Alle emner</option></select></label><label>Niveau<select data-bank-level><option value="">Alle niveauer</option>${[1,2,3,4].map(level => `<option value="${level}">${level}</option>`).join('')}</select></label><label>Type<select data-bank-type><option value="">Alle typer</option>${Object.entries(labels).map(([key,label]) => `<option value="${key}">${label}</option>`).join('')}</select></label></section>
        <div class="bank-import-list" data-bank-list aria-live="polite"></div>
        <footer class="bank-import-footer"><div class="bank-import-settings"><span data-bank-count>0 valgt</span><label>Point pr. opgave<input type="number" min="0" step="1" data-bank-points value="${Number(defaultPoints) || 0}"></label><label data-bank-tolerance-wrap hidden>Tolerance for årstal ±<input type="number" min="0" step="1" data-bank-tolerance value="10"></label></div><p class="bank-import-status" data-bank-status role="status" aria-live="polite"></p><div class="bank-import-actions"><button type="button" class="bank-import-secondary" data-bank-fill>Fyld alle poster tilfældigt</button><button type="button" class="bank-import-primary" data-bank-add disabled>Tilføj 0 til post</button></div></footer>`;
      document.body.append(dialog);
      const search = dialog.querySelector('[data-bank-search]'), category = dialog.querySelector('[data-bank-category]'), level = dialog.querySelector('[data-bank-level]'), type = dialog.querySelector('[data-bank-type]');
      const list = dialog.querySelector('[data-bank-list]'), count = dialog.querySelector('[data-bank-count]'), status = dialog.querySelector('[data-bank-status]');
      const pointsInput = dialog.querySelector('[data-bank-points]'), toleranceInput = dialog.querySelector('[data-bank-tolerance]');
      const selected = new Set();
      const categoryCounts = new Map(); available.forEach(item => categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1));
      [...categoryCounts].sort((a,b) => a[0].localeCompare(b[0], 'da')).forEach(([name,total]) => { const option = document.createElement('option'); option.value = name; option.textContent = `${name} (${total})`; category.append(option); });
      const filtered = () => { const term = normalize(search.value); return available.filter(item => (!term || normalize(`${item.question} ${item.category}`).includes(term)) && (!category.value || item.category === category.value) && (!level.value || item.level === Number(level.value)) && (!type.value || item.type === type.value)); };
      const render = () => {
        const shown = filtered();
        list.innerHTML = shown.length ? shown.map(item => `<label class="bank-import-row ${item.used ? 'is-used' : ''} ${selected.has(item.id) ? 'is-selected' : ''}"><input type="checkbox" data-bank-item="${esc(item.id)}" ${selected.has(item.id) ? 'checked' : ''} ${item.used ? 'disabled' : ''}><span class="bank-import-copy"><b>${esc(item.question)}</b><small>${esc(item.category)} · Niveau ${item.level} · ${esc(typeName(item.type))}${item.used ? ' · Brugt' : ''}</small></span></label>`).join('') : '<p class="bank-import-empty">Ingen spørgsmål passer til filtrene.</p>';
        const selectedItems = available.filter(item => selected.has(item.id) && !item.used);
        count.textContent = `${selectedItems.length} valgt`;
        dialog.querySelector('[data-bank-add]').textContent = `Tilføj ${selectedItems.length} til ${stopName}`;
        dialog.querySelector('[data-bank-add]').disabled = selectedItems.length === 0;
        dialog.querySelector('[data-bank-tolerance-wrap]').hidden = !selectedItems.some(item => item.kind === 'timeline');
        dialog.querySelector('[data-bank-fill]').disabled = stops.filter(stop => !stop.activities?.length).length === 0 || !shown.some(item => !item.used);
        list.querySelectorAll('[data-bank-item]').forEach(input => input.addEventListener('change', () => { const item = available.find(row => row.id === input.dataset.bankItem); if (input.checked) selected.add(item.id); else selected.delete(item.id); render(); }));
      };
      [search, category, level, type].forEach(input => input.addEventListener(input === search ? 'input' : 'change', render));
      const close = () => { if (dialog.open) dialog.close(); dialog.remove(); resolve(); };
      dialog.querySelector('.bank-import-close').addEventListener('click', close);
      dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
      dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
      dialog.querySelector('[data-bank-add]').addEventListener('click', async event => {
        const button = event.currentTarget;
        const selectedItems = available.filter(item => selected.has(item.id) && !item.used);
        if (!selectedItems.length) return;
        button.disabled = true;
        try { status.textContent = 'Gemmer opgaver…'; await onAdd(selectedItems.map(item => convert(item, { points: pointsInput.value, tolerance: toleranceInput.value }))); close(); }
        catch (error) { status.textContent = `Kunne ikke gemme: ${error.message}`; button.disabled = false; }
      });
      dialog.querySelector('[data-bank-fill]').addEventListener('click', async event => {
        const button = event.currentTarget;
        const emptyStops = stops.filter(stop => !stop.activities?.length);
        const pool = filtered().filter(item => !item.used);
        if (!emptyStops.length || !pool.length) return;
        if (pool.length < emptyStops.length) { status.textContent = `Filtret har ${pool.length} spørgsmål til ${emptyStops.length} tomme poster. Vælg et bredere filter.`; return; }
        if (!window.confirm(`Læg ét spørgsmål på ${emptyStops.length} poster uden opgaver?`)) return;
        button.disabled = true;
        try { status.textContent = 'Fylder posterne…'; const shuffled = shuffle(pool); await onFill(emptyStops.map((stop, index) => ({ stopId: stop.id, entry: convert(shuffled[index], { points: pointsInput.value, tolerance: toleranceInput.value }) }))); close(); }
        catch (error) { status.textContent = `Kunne ikke gemme: ${error.message}`; button.disabled = false; }
      });
      render(); dialog.showModal(); search.focus();
    }));
  }
  return { load, open, convert, questionFor, normalize, typeName, shuffle, allowedByLicense, BANK_TILLAD_NC };
});
