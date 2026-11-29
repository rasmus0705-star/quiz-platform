'use strict';
(() => {
  const root = document.querySelector('#builder');
  const cfg = window.QUIZ_CONFIG || {};
  const english = localStorage.getItem('quizjagten-language') === 'en';
  const t = (da, en) => english ? en : da;
  if (english) { document.documentElement.lang = 'en'; document.title = 'Create your own quiz ? Quizjagten'; const back = document.querySelector('[data-home] span'); if (back) back.textContent = 'Home'; }
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const blankQuestion = type => type === 'year'
    ? { type, event: '', year: new Date().getFullYear(), explanation: '' }
    : { type: 'choice', question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' };
  const params = new URLSearchParams(location.search);
  const editCode = (params.get('edit') || '').toUpperCase();
  const editSecret = params.get('secret') || '';
  const state = { title: '', questions: Array.from({length:5}, () => blankQuestion()), code: '', secret: '', expires: '', busy: false };
  let client;

  function escapeHtml(value){return esc(value);}
  function readForm(){
    state.title = root.querySelector('#quiz-title')?.value || '';
    root.querySelectorAll('.question-card').forEach((card, index) => {
      const type = card.querySelector('[data-field="type"]').value;
      const q = type === 'year' ? blankQuestion('year') : blankQuestion('choice');
      if(type === 'year'){
        q.event = card.querySelector('[data-field="event"]').value;
        q.year = Number(card.querySelector('[data-field="year"]').value);
      }else{
        q.question = card.querySelector('[data-field="question"]').value;
        q.options = [...card.querySelectorAll('[data-field="option"]')].map(input => input.value);
        q.correctIndex = Number(card.querySelector('[data-field="correctIndex"]').value);
      }
      q.explanation = card.querySelector('[data-field="explanation"]').value;
      state.questions[index] = q;
    });
  }
  function questionMarkup(question, index){
    const year = question.type === 'year';
    const fields = year
      ? `<div class="field full"><label>${t('Begivenhed','Event')}</label><textarea data-field="event" maxlength="240" required placeholder="${t('Skriv en entydig begivenhed','Describe one specific event')}">${esc(question.event)}</textarea></div><div class="field"><label>${t('Årstal','Year')}</label><input data-field="year" type="number" min="1" max="2100" value="${esc(question.year)}" required></div>`
      : `<div class="field full"><label>${t('Spørgsmål','Question')}</label><textarea data-field="question" maxlength="240" required>${esc(question.question)}</textarea></div><div class="field full"><label>${t('Svarmuligheder','Answer options')}</label><div class="options-fields">${question.options.map((option, i) => `<input data-field="option" maxlength="120" required aria-label="${t('Svarmulighed','Answer option')} ${i+1}" placeholder="${t('Svar','Answer')} ${i+1}" value="${esc(option)}">`).join('')}</div></div><div class="field full"><label>${t('Rigtigt svar','Correct answer')}</label><select data-field="correctIndex">${question.options.map((_, i) => `<option value="${i}" ${Number(question.correctIndex)===i?'selected':''}>${t('Svar','Answer')} ${i+1}</option>`).join('')}</select></div>`;
    return `<section class="question-card" data-index="${index}"><div class="question-head"><span>${t('Spørgsmål','Question')} ${index+1}</span><button class="btn danger" type="button" data-remove="${index}" ${state.questions.length<=5?'disabled':''}>${t('Fjern','Remove')}</button></div><div class="question-fields"><div class="field full"><label>${t('Type','Type')}</label><select data-field="type"><option value="choice" ${!year?'selected':''}>${t('Flere svarmuligheder','Multiple choice')}</option><option value="year" ${year?'selected':''}>${t('Årstal','Year')}</option></select></div>${fields}<div class="field full"><label>${t('Forklaring (valgfri)','Explanation (optional)')}</label><textarea data-field="explanation" maxlength="500">${esc(question.explanation)}</textarea></div></div></section>`;
  }
  function previewMarkup(){
    const title = root.querySelector('#quiz-title')?.value || state.title || t('Din quiz','Your quiz');
    const cards = state.questions.map((q,i) => q.type === 'year'
      ? `<article class="preview-question"><strong>${i+1}. ${esc(q.event || t('Begivenheden vises her','Your event appears here'))}</strong><span class="muted">${t('Årstal','Year')}: ${esc(q.year || '—')}</span></article>`
      : `<article class="preview-question"><strong>${i+1}. ${esc(q.question || t('Dit spørgsmål vises her','Your question appears here'))}</strong><div class="preview-options">${q.options.map((o,j)=>`<span class="preview-option ${Number(q.correctIndex)===j?'correct':''}">${esc(o || t(`Svar ${j+1}`,`Answer ${j+1}`))}${Number(q.correctIndex)===j?' ✓':''}</span>`).join('')}</div></article>`).join('');
    root.querySelector('#preview').innerHTML = `<h2>${esc(title)}</h2>${cards}`;
  }
  function draw(message='', isError=false){
    root.innerHTML = `<div class="builder-heading"><div><h1>${editCode?t('Redigér din quiz','Edit your quiz'):t('Lav din egen quiz','Create your own quiz')}</h1><p>${t('Skriv 5–30 spørgsmål. Forhåndsvisningen opdateres, mens du arbejder.','Add 5–30 questions. The preview updates as you work.')}</p></div><span class="muted">${state.questions.length} / 30 ${t('spørgsmål','questions')}</span></div>
      <div id="notice" class="notice ${isError?'error':''}" ${message?'':'hidden'}>${esc(message)}</div>
      <div class="builder-layout"><form id="quiz-form" class="editor-panel" novalidate><div class="field"><label for="quiz-title">${t('Quiztitel','Quiz title')}</label><input id="quiz-title" maxlength="80" required value="${esc(state.title)}" placeholder="${t('Fx familiequiz 2026','For example, family quiz 2026')}"><small>${t('1–80 tegn','1–80 characters')}</small></div><div id="questions" class="questions">${state.questions.map(questionMarkup).join('')}</div>
        <div class="actions"><button id="add-question" class="btn" type="button" ${state.questions.length>=30?'disabled':''}>＋ ${t('Tilføj spørgsmål','Add question')}</button><button class="btn primary" type="submit" ${state.busy?'disabled':''}>${state.busy?t('Gemmer…','Saving…'):editCode?t('Gem ændringer','Save changes'):t('Gem quiz','Save quiz')}</button></div>
      </form><aside id="preview" class="preview-panel" aria-label="${t('Forhåndsvisning','Preview')}"></aside></div>
      <section id="result" class="result-panel" ${state.code?'':'hidden'}></section>`;
    previewMarkup();
    root.querySelector('#quiz-title').addEventListener('input',previewMarkup);
    root.querySelectorAll('.question-card [data-field]').forEach(input=>input.addEventListener('input',()=>{readForm();previewMarkup();}));
    root.querySelectorAll('[data-remove]').forEach(button=>button.addEventListener('click',()=>{readForm();if(state.questions.length>5){state.questions.splice(Number(button.dataset.remove),1);draw();}}));
    root.querySelectorAll('[data-field="type"]').forEach((select,index)=>select.addEventListener('change',()=>{readForm();state.questions[index]=blankQuestion(select.value);draw();}));
    root.querySelector('#add-question').addEventListener('click',()=>{readForm();if(state.questions.length<30){state.questions.push(blankQuestion('choice'));draw();}});
    root.querySelector('#quiz-form').addEventListener('submit',save);
    if(state.code) showResult();
  }
  function collect(){
    readForm();
    const title=state.title.trim();
    if(title.length<1||title.length>80)throw new Error(t('Titlen skal være 1–80 tegn.','The title must be 1–80 characters.'));
    if(state.questions.length<5||state.questions.length>30)throw new Error(t('Quizzen skal have 5–30 spørgsmål.','The quiz must have 5–30 questions.'));
    for(let i=0;i<state.questions.length;i++){
      const q=state.questions[i];
      if(q.type==='choice'){
        if(!q.question.trim()||q.options.some(o=>!o.trim()))throw new Error(t(`Udfyld spørgsmål ${i+1} og alle fire svar.`,`Complete question ${i+1} and all four answers.`));
      }else if(!q.event.trim()||!Number.isInteger(q.year)||q.year<1||q.year>2100)throw new Error(t(`Udfyld begivenhed og årstal i spørgsmål ${i+1}.`,`Complete the event and year in question ${i+1}.`));
    }
    return {title,questions:state.questions};
  }
  async function getClient(){
    if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY)throw new Error(t('Supabase er ikke konfigureret.','Supabase is not configured.'));
    if(!window.supabase?.createClient)throw new Error(t('Supabase-klienten kunne ikke indlæses. Tjek forbindelsen.','Could not load Supabase. Check your connection.'));
    client ||= window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
    return client;
  }
  function deviceId(){
    const key='qj-custom-quiz-device-id';
    try { const saved=localStorage.getItem(key); if(saved&&/^[a-z0-9-]{16,64}$/i.test(saved))return saved; } catch {}
    const value=crypto.randomUUID?crypto.randomUUID():`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    try { localStorage.setItem(key,value); } catch {}
    return value;
  }
  async function save(event){
    event.preventDefault();let payload;
    try{payload=collect();}catch(error){draw(error.message,true);return;}
    state.busy=true;draw();
    try{
      const sb=await getClient();
      const result=editCode
        ? await sb.rpc('qj_update_custom_quiz',{p_code:editCode,p_edit_secret:editSecret,p_title:payload.title,p_questions:payload.questions})
        : await sb.rpc('qj_create_custom_quiz_limited',{p_title:payload.title,p_questions:payload.questions,p_device_id:deviceId()});
      if(result.error)throw new Error(result.error.message||t('Quizzen kunne ikke gemmes.','The quiz could not be saved.'));
      const data=Array.isArray(result.data)?result.data[0]:result.data;
      if(!data)throw new Error(t('Supabase returnerede ikke quizkoden.','Supabase did not return a quiz code.'));
      state.code=data.code||editCode;state.secret=data.edit_secret||editSecret;state.expires=data.expires_at||'';state.busy=false;draw(t('Quizzen er gemt. Gem dit private redigeringslink.','Quiz saved. Keep your private edit link.'),false);
    }catch(error){state.busy=false;draw(error.message||t('Quizzen kunne ikke gemmes.','The quiz could not be saved.'),true);}
  }
  function showResult(){
    const share=new URL('./index.html',location.href);share.searchParams.set('egen',state.code);
    const edit=new URL('./builder.html',location.href);edit.searchParams.set('edit',state.code);edit.searchParams.set('secret',state.secret);
    const expiry=state.expires?new Date(state.expires).toLocaleDateString(english?'en-GB':'da-DK'):'';
    const result=root.querySelector('#result');if(!result)return;
    result.hidden=false;
    result.innerHTML=`<h2>${t('Quizzen er klar','Your quiz is ready')} · ${esc(state.code)}</h2><p class="muted">${t('Quizkoden er også','You can also use the quiz code')} <strong>${esc(state.code)}</strong>. ${expiry?t('Udløber','Expires')+' '+esc(expiry):''}</p><div class="result-link"><strong>${t('Delelink','Share link')}</strong><a href="${esc(share.href)}">${esc(share.href)}</a><button class="btn" data-copy="share">${t('Kopiér delelink','Copy share link')}</button></div><div class="result-link"><strong>${t('Privat redigeringslink – del det ikke','Private edit link — keep it private')}</strong><a href="${esc(edit.href)}">${esc(edit.href)}</a><button class="btn" data-copy="edit">${t('Kopiér redigeringslink','Copy edit link')}</button></div><div class="actions"><button class="btn" id="extend-expiry">${t('Forlæng 90 dage','Extend by 90 days')}</button><a class="btn" href="./">${t('Til forsiden','Home')}</a></div>`;
    result.querySelector('[data-copy="share"]').onclick=()=>copy(share.href);
    result.querySelector('[data-copy="edit"]').onclick=()=>copy(edit.href);
    result.querySelector('#extend-expiry').onclick=extend;
  }
  async function copy(value){try{await navigator.clipboard.writeText(value);alert(t('Link kopieret','Link copied'));}catch{prompt(t('Kopiér linket','Copy this link'),value);}}
  async function extend(){
    try{const sb=await getClient();const {data,error}=await sb.rpc('qj_extend_custom_quiz',{p_code:state.code,p_edit_secret:state.secret});if(error)throw error;state.expires=(Array.isArray(data)?data[0]:data)?.expires_at||'';showResult();}catch(error){const notice=root.querySelector('#notice');notice.hidden=false;notice.classList.add('error');notice.textContent=error.message||t('Quizzen kunne ikke forlænges.','Could not extend the quiz.');}
  }
  async function loadEdit(){
    if(!editCode&&!editSecret)return;
    if(!editCode||!editSecret){draw(t('Redigeringslinket mangler quizkode eller privat nøgle.','The edit link is missing its quiz code or private key.'),true);return;}
    try{const sb=await getClient();const {data,error}=await sb.rpc('qj_get_custom_quiz_for_edit',{p_code:editCode,p_edit_secret:editSecret});if(error)throw error;const quiz=Array.isArray(data)?data[0]:data;if(!quiz)throw new Error(t('Redigeringslinket er ugyldigt.','This edit link is not valid.'));state.title=quiz.title;state.questions=quiz.questions;state.code=quiz.code;state.secret=editSecret;state.expires=quiz.expires_at;draw();}
    catch(error){state.questions=Array.from({length:5},()=>blankQuestion());draw(error.message||t('Quizzen kunne ikke hentes.','Could not load this quiz.'),true);}
  }
  root.addEventListener('click',event=>{if(event.target.closest('[data-home]')){event.preventDefault();location.href='./index.html';}});
  if(editCode||editSecret){root.innerHTML=`<p class="loading">${t('Henter quiz…','Loading quiz…')}</p>`;loadEdit();}else draw();
})();
