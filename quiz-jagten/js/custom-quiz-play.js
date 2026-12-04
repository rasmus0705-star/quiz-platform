'use strict';
(() => {
  const root = document.querySelector('#app');
  const baseConfig = window.QUIZ_CONFIG || {};
  let client = null;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t = (language, da, en) => language === 'en' ? en : da;
  function shell(language, content){document.documentElement.lang=language;root.innerHTML=`<div class="screen custom-quiz-play"><header class="top"><a class="home-logo" href="./" data-back>Quizjagten</a></header>${content}</div>`;window.QJAnalytics?.onRender(root);root.querySelector('[data-back]')?.addEventListener('click',event=>{event.preventDefault();location.href='./index.html';});}
  async function supabase(){
    if(!baseConfig.SUPABASE_URL||!baseConfig.SUPABASE_ANON_KEY)throw new Error('Supabase is not configured.');
    if(!window.supabase?.createClient){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';script.onload=resolve;script.onerror=()=>reject(new Error('Could not load Supabase.'));document.head.append(script);});}
    client ||= window.supabase.createClient(baseConfig.SUPABASE_URL,baseConfig.SUPABASE_ANON_KEY);
    return client;
  }
  function deviceId(){
    const key='qj-custom-quiz-device-id';
    try { const saved=localStorage.getItem(key); if(saved&&/^[a-z0-9-]{16,64}$/i.test(saved))return saved; } catch {}
    const value=crypto.randomUUID?crypto.randomUUID():`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    try { localStorage.setItem(key,value); } catch {}
    return value;
  }
  function reportControls(language,code){return `<section class="custom-report"><p>${t(language,'Noget galt med quizzen?','Something wrong with this quiz?')}</p><div class="row"><button class="btn" data-report="error">${t(language,'Meld fejl','Report an error')}</button><button class="btn" data-report="inappropriate">${t(language,'Upassende indhold','Inappropriate content')}</button></div><small class="custom-report-status" role="status"></small></section>`;}
  function bindReports(language,code){root.querySelectorAll('[data-report]').forEach(button=>button.onclick=async()=>{const comment=prompt(t(language,'Beskriv kort, hvad der er galt (valgfrit):','Briefly describe the issue (optional):'),'')||'';if(comment.length>500){const status=root.querySelector('.custom-report-status');if(status)status.textContent=t(language,'Beskeden må højst være 500 tegn.','The comment can be at most 500 characters.');return;}button.disabled=true;try{const sb=await supabase();const {error}=await sb.rpc('qj_report_custom_quiz',{p_code:code,p_reason:button.dataset.report,p_comment:comment,p_device_id:deviceId()});if(error)throw error;const status=root.querySelector('.custom-report-status');if(status)status.textContent=t(language,'Tak, vi har modtaget din melding.','Thanks, your report was received.');}catch(error){const status=root.querySelector('.custom-report-status');if(status)status.textContent=error.message||t(language,'Meldingen kunne ikke sendes.','Could not send the report.');button.disabled=false;}});}
  function entry({language='da',onHome}={}){
    const l=language==='en'?'en':'da';
    shell(l,`<h1 class="title">${t(l,'Spil en brugerquiz','Play a community quiz')}</h1><p class="lead">${t(l,'Skriv koden til den quiz, nogen har lavet (8 tegn), eller åbn delelinket.','Enter the code for the user-created quiz (8 characters) or open its share link.')}</p><form id="custom-code-form" class="field"><label class="lbl" for="custom-code">${t(l,'Kode til en quiz, som nogen har lavet (8 tegn)','Code for a user-created quiz (8 characters)')}</label><input id="custom-code" class="text-input" maxlength="8" minlength="8" pattern="[A-Fa-f0-9]{8}" autocomplete="off" required placeholder="AB12CD34"><p id="custom-code-error" class="custom-error" role="alert"></p><button class="btn primary" type="submit">${t(l,'Start quizzen','Start quiz')}</button><button class="btn" type="button" id="custom-home">${t(l,'Til forsiden','Home')}</button></form>`);
    root.querySelector('#custom-code').focus();
    root.querySelector('#custom-home').onclick=()=>onHome?onHome():location.assign('./index.html');
    root.querySelector('#custom-code-form').onsubmit=event=>{event.preventDefault();const code=root.querySelector('#custom-code').value.trim().toUpperCase();if(!/^[A-F0-9]{8}$/.test(code)){root.querySelector('#custom-code-error').textContent=t(l,'Koden skal være otte tegn.','The code must be eight characters.');return;}play(code,{language:l,onHome});};
  }
  async function play(code,{language='da',onHome}={}){
    const l=language==='en'?'en':'da';code=String(code||'').toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,8);
    if(!/^[A-F0-9]{8}$/.test(code)){return entry({language:l,onHome});}
    shell(l,`<p class="loading">${t(l,'Henter quizzen…','Loading quiz…')}</p>`);
    let quiz;
    try{const sb=await supabase();const {data,error}=await sb.rpc('qj_get_custom_quiz',{p_code:code});if(error)throw error;quiz=Array.isArray(data)?data[0]:data;if(!quiz||!Array.isArray(quiz.questions)||!quiz.questions.length)throw new Error(t(l,'Quizzen findes ikke eller er udløbet.','This quiz was not found or has expired.'));}
    catch(error){shell(l,`<h1 class="title">${t(l,'Quizzen kunne ikke åbnes','Could not open the quiz')}</h1><p class="lead">${esc(error.message)}</p><button class="btn primary" id="try-code">${t(l,'Prøv en anden kode','Try another code')}</button><button class="btn" id="custom-home">${t(l,'Til forsiden','Home')}</button>`);root.querySelector('#try-code').onclick=()=>entry({language:l,onHome});root.querySelector('#custom-home').onclick=()=>onHome?onHome():location.assign('./index.html');return;}
    const state={index:0,score:0,answered:false};
    const intro=()=>{state.index=0;state.score=0;state.answered=false;shell(l,`<span class="custom-user-label">${t(l,'Lavet af en bruger','User-created')}</span><h1 class="title">${esc(quiz.title)}</h1><p class="lead">${quiz.questions.length} ${t(l,'spørgsmål','questions')}</p><button class="btn primary" id="custom-start">${t(l,'Start quizzen','Start quiz')}</button><button class="btn" id="custom-home">${t(l,'Til forsiden','Home')}</button>${reportControls(l,code)}`);root.querySelector('#custom-start').onclick=question;root.querySelector('#custom-home').onclick=()=>onHome?onHome():location.assign('./index.html');bindReports(l,code);};
    const question=()=>{
      state.answered=false;
      if(state.index>=quiz.questions.length)return finish();
      const q=quiz.questions[state.index],year=q.type==='year';
      const input=year?`<label class="lbl" for="custom-year">${t(l,'Dit årstal','Your year guess')}</label><input id="custom-year" class="text-input" type="number" min="1" max="2100" inputmode="numeric" required>`:`<div class="custom-options">${(q.options||[]).map((option,index)=>`<button class="tile" type="button" data-answer="${index}">${esc(option)}</button>`).join('')}</div>`;
      shell(l,`<div class="custom-progress"><span>${t(l,'Spørgsmål','Question')} ${state.index+1} ${t(l,'af','of')} ${quiz.questions.length}</span><b>${state.score} ${t(l,'point','points')}</b></div><div class="custom-progress-track"><i style="width:${Math.round(state.index/quiz.questions.length*100)}%"></i></div><span class="custom-user-label">${t(l,'Lavet af en bruger','User-created')}</span><h1 class="question">${esc(year?q.event:q.question)}</h1><div id="custom-answer-controls">${input}${year?`<button class="btn primary" id="submit-year">${t(l,'Svar','Answer')}</button>`:''}</div><div id="custom-feedback" aria-live="polite"></div>${reportControls(l,code)}`);
      if(year)root.querySelector('#submit-year').onclick=()=>submit(root.querySelector('#custom-year').value);
      else root.querySelectorAll('[data-answer]').forEach(button=>button.onclick=()=>submit(button.dataset.answer));
      bindReports(l,code);
      async function submit(answer){
        if(state.answered)return;
        if(year&&(!Number.isInteger(Number(answer))||Number(answer)<1||Number(answer)>2100)){root.querySelector('#custom-year').focus();return;}
        state.answered=true;root.querySelectorAll('[data-answer],#submit-year').forEach(button=>button.disabled=true);
        const feedback=root.querySelector('#custom-feedback');feedback.innerHTML=`<p class="muted">${t(l,'Tjekker svar…','Checking answer…')}</p>`;
        try{const sb=await supabase();const {data,error}=await sb.rpc('qj_check_custom_quiz_answer',{p_code:code,p_question_index:state.index,p_answer:String(answer)});if(error)throw error;const result=Array.isArray(data)?data[0]:data;if(result?.correct)state.score+=100;const expected=year?`${t(l,'Årstal','Year')}: ${result.expected}`:`${t(l,'Rigtigt svar','Correct answer')}: ${result.expected}`;feedback.innerHTML=`<h2 class="verdict ${result?.correct?'ok':'no'}">${result?.correct?t(l,'Rigtigt +100','Correct +100'):t(l,'Forkert','Incorrect')}</h2><p>${esc(expected)}</p>${result?.explanation?`<p class="explain">${esc(result.explanation)}</p>`:''}<button class="btn primary" id="custom-next">${state.index===quiz.questions.length-1?t(l,'Se resultat','See results'):t(l,'Næste','Next')}</button>`;root.querySelector('#custom-next').onclick=()=>{state.index++;question();};}
        catch(error){state.answered=false;feedback.innerHTML=`<p class="custom-error">${esc(error.message||t(l,'Svaret kunne ikke kontrolleres.','Could not check the answer.'))}</p>`;root.querySelectorAll('[data-answer],#submit-year').forEach(button=>button.disabled=false);}
      }
    };
    const finish=()=>{shell(l,`<span class="custom-user-label">${t(l,'Lavet af en bruger','User-created')}</span><h1 class="title">${t(l,'Quizzen er færdig','Quiz complete')}</h1><p class="custom-final-score">${state.score} ${t(l,'point','points')}</p><h2>${esc(quiz.title)}</h2><button class="btn primary" id="custom-again">${t(l,'Spil igen','Play again')}</button><button class="btn" id="custom-home">${t(l,'Til forsiden','Home')}</button>${reportControls(l,code)}`);root.querySelector('#custom-again').onclick=intro;root.querySelector('#custom-home').onclick=()=>onHome?onHome():location.assign('./index.html');bindReports(l,code);};
    intro();
  }
  window.QJCustomQuizPlay={entry,play,deviceId};
})();
