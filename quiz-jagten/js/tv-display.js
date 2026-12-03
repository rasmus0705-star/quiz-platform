'use strict';

(() => {
  const config=window.QUIZ_CONFIG||{},query=new URLSearchParams(location.search);
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ';
  const randomCode=()=>Array.from({length:4},()=>alphabet[crypto.getRandomValues(new Uint32Array(1))[0]%alphabet.length]).join('');
  const code=(query.get('code')||randomCode()).toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
  const $=selector=>document.querySelector(selector);
  const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const els={state:$('#tv-state'),pair:$('#tv-pair'),lobby:$('#tv-lobby'),stage:$('#tv-stage'),scoreboard:$('#tv-scoreboard'),timeline:$('#tv-timeline'),timelineRules:$('#tv-timeline-rules'),nextGame:$('#tv-next-game'),intro:$('#tv-intro'),podium:$('#tv-podium'),mode:$('#tv-mode'),players:$('#tv-player-bubbles')};
  const rootUrl=new URL('index.html',location.href);
  const controllerUrl=new URL(rootUrl);controllerUrl.searchParams.set('styr',code);
  const playerUrl=new URL(rootUrl);playerUrl.searchParams.set('rum',code);
  if(query.get('transport')==='local'&&query.get('dev')==='1')for(const url of [controllerUrl,playerUrl]){url.searchParams.set('dev','1');url.searchParams.set('transport','local');}
  $('#tv-code').textContent=code;$('#tv-control-link').href=controllerUrl.href;$('#tv-control-link').textContent=controllerUrl.href;
  $('#tv-room-code').textContent=code;
  const joinAddress=`${location.host}${rootUrl.pathname}`;
  $('#tv-lobby-address').innerHTML=escapeHtml(joinAddress).replaceAll('/','/<wbr>');$('#tv-lobby-address').href=playerUrl.href;
  if(!query.has('code')){const url=new URL(location.href);url.searchParams.set('code',code);history.replaceState(null,'',url.href);}

  let qrReady=false,boardReady=false,channel=null,tvClient=null,helloTimer=null,paired=false,manualTvMode=false,tvMode=false,soundEnabled=false,tvAudio=null;
  function loadExternalScript(src){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.async=true;script.onload=resolve;script.onerror=()=>reject(new Error(`Could not load ${src}`));document.head.append(script);});}
  const lobbyPlayers=new Map(),playerColors=['#ff4d6d','#4dabff','#ffd23f','#3ddc97','#b388ff','#ff8c42','#00e5ff','#ff6ec7'],animals=['🦊','🦉','🐻','🐇','🐺','🐈','🦅','🦡'];
  let timelineFrame=0,timelineTimers=[],timelineDisplayKey='',timelineLandedKey='',timelineProgressTimer=null,timelineNextTimer=null,rulesTimer=null;
  const timelineText=(card,language)=>language==='en'?(card?.event_en||card?.event||''):(card?.event||'');
  const clearTimelineTimers=()=>{timelineTimers.forEach(clearTimeout);timelineTimers=[];};
  function timelineYearAxis(answers,players,year,language,playerColor){
    const guesses=players.flatMap(player=>Number.isFinite(Number(answers[player.id]?.year))?[{player,year:Number(answers[player.id].year),correct:!!answers[player.id].correctGap}]:[]);
    const values=[year,...guesses.map(item=>item.year)],low=Math.min(...values),high=Math.max(...values),raw=Math.max(1,(high-low)/6),power=10**Math.floor(Math.log10(raw)),step=([1,2,5,10].find(value=>value*power>=raw)||10)*power;
    let min=Math.floor((low-step)/step)*step,max=Math.ceil((high+step)/step)*step;if(max<=min)max=min+step*6;
    const ticks=[];for(let value=min;value<=max&&ticks.length<9;value+=step)ticks.push(value);
    const markers=[];for(const item of guesses.sort((a,b)=>a.year-b.year)){const left=Math.max(0,Math.min(100,(item.year-min)/(max-min)*100)),group=markers.at(-1),mergeDistance=group?Math.max(3.5,Math.min(22,group.players.length*2.5)):0;if(group&&left-group.left<mergeDistance){group.players.push(item);group.left=(group.left*(group.players.length-1)+left)/group.players.length;}else markers.push({left,players:[item]});}
    const lanes=[];for(const marker of markers){let lane=lanes.findIndex(last=>marker.left-last>=4.2);if(lane<0)lane=lanes.length;lanes[lane]=marker.left;marker.lane=lane;}
    const trueLeft=Math.max(0,Math.min(100,(year-min)/(max-min)*100));
    return `<span class="tv-timeline-axis-label">${language==='en'?'YEAR GUESSES':'ÅRSTALSGÆT'}</span><div class="tv-timeline-axis-line"></div>${ticks.map((value,index)=>`<span class="tv-timeline-axis-tick" style="left:${(value-min)/(max-min)*100}%">${value}</span>`).join('')}<i class="tv-timeline-axis-true" style="left:${trueLeft}%" title="${language==='en'?'Correct year':'Rigtigt år'}: ${year}"></i>${markers.map(({players:group,left,lane})=>`<span class="tv-timeline-axis-pack" style="left:${left}%;--guess-lane:${lane}" title="${group.map(({player,year:guess})=>`${escapeHtml(player.name||'Guest')}: ${guess}`).join(' · ')}">${group.slice(0,8).map(({player,correct})=>`<i class="tv-timeline-axis-guess ${correct?'is-correct':'is-wrong'}" style="--player-color:${playerColor(player)}">${escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i>`).join('')}${group.length>8?`<b>+${group.length-8}</b>`:''}</span>`).join('')}`;
  }
  function renderTimeline(data,state){
    const language=data.language==='en'?'en':'da';
    els.timelineRules.hidden=true;
    const displayKey=JSON.stringify([state.round,state.card?.id]);
    let phase=state.phase;
    if(phase==='timeline-question')timelineLandedKey='';
    if(phase==='timeline-reveal'&&timelineLandedKey===displayKey){state={...state,phase:'timeline-landed'};phase='timeline-landed';}
    const question=phase==='timeline-question',revealing=phase==='timeline-reveal',landed=phase==='timeline-landed',final=phase==='end';
    els.timeline.hidden=false;els.scoreboard.hidden=true;els.intro.hidden=true;els.podium.hidden=true;
    els.timeline.dataset.phase=revealing||landed?'reveal':question?'question':'final';
    els.timeline.dataset.animationDone=landed?'true':'false';
    const round=$('#tv-timeline-round');
    round.textContent=final?(language==='en'?'Final standings':'Endelig stilling'):`${language==='en'?'TIMELINE':'TIDSLINJEN'} · ${language==='en'?'Round':'Runde'} ${state.round||0} ${language==='en'?'of':'af'} ${state.total||10}`;
    $('#tv-timeline-dots').innerHTML=Array.from({length:Number(state.total)||10},(_,index)=>`<i class="${index<(Number(state.round)||0)?'is-active':''}"></i>`).join('');
    $('#tv-timeline-category').textContent=state.card?.region==='dk'?(language==='en'?'Denmark':'Danmark'):state.card?.region==='world'?(language==='en'?'World':'Verden'):(state.card?.category||'');
    $('#tv-timeline-event').textContent=timelineText(state.card,language);
    $('#tv-timeline-prompt').textContent=final?(language==='en'?'Game complete':'Spillet er færdigt'):(revealing||landed?'':language==='en'?'When did this happen? Place it on the timeline.':'Hvornår skete det? Placér begivenheden på tidslinjen.');
    const year=$('#tv-timeline-year');
    if(question){year.hidden=true;year.textContent='';}
    else if(revealing||landed){year.hidden=false;if(revealing){if(timelineDisplayKey!==`${state.round}:${state.card?.id}`){year.textContent='0';year.dataset.value='0';}}else year.textContent=String(state.card?.year||'');}
    const full=state.timeline||[],prior=state.priorTimeline||full.filter(item=>item.id!==state.card?.id),displayTimeline=revealing?prior:full;
    const animateInsert=landed&&timelineLandedKey!==displayKey,flipOrigin=animateInsert?$('#tv-timeline-event').getBoundingClientRect():null;
    const beforeCards=animateInsert?new Map([...$('#tv-timeline-track').querySelectorAll('.tv-timeline-card')].map(element=>[element.dataset.cardId,element.getBoundingClientRect()])):new Map();
    const focusId=question?displayTimeline[Math.floor(displayTimeline.length/2)]?.id:(revealing?displayTimeline.reduce((nearest,item)=>Math.abs(item.year-state.card.year)<Math.abs(nearest.year-state.card.year)?item:nearest,displayTimeline[0]||{id:''}).id:state.card?.id);
    let focusYear=Number(state.card?.year);
    if(!Number.isFinite(focusYear)&&displayTimeline.length)focusYear=displayTimeline[Math.floor(displayTimeline.length/2)].year;
    const windowResult=window.QJTimelineLive?.visibleWindow(displayTimeline,focusId,13)||{cards:displayTimeline.slice(0,13),start:0,total:displayTimeline.length};
    const shown=windowResult.cards||[],start=windowResult.start||0,total=displayTimeline.length;
    const first=displayTimeline[0]?.year||0,last=displayTimeline.at(-1)?.year||first;
    const revealVisible=revealing||landed;
    const answers=state.answersByPlayer||{},players=data.players||[],answersForGap=index=>players.filter(player=>{const answer=answers[player.id];if(!Number.isInteger(answer?.gap))return false;if(!landed)return answer.gap===index;if(answer.correctGap)return false;const postGap=answer.gap<=insertedAt?answer.gap:answer.gap+1;return postGap===index;}),playerColor=player=>playerColors[Math.max(0,players.indexOf(player))%playerColors.length];
    const avatarMarkup=(player,correct)=>`<i class="tv-timeline-vote ${correct?'is-correct':'is-wrong'}" style="--player-color:${playerColor(player)}" title="${escapeHtml(player.name||'Guest')}">${escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i>`;
    const packVotes=list=>`${list.slice(0,8).map(player=>avatarMarkup(player,!!answers[player.id]?.correctGap)).join('')}${list.length>8?`<b class="tv-timeline-vote-more">+${list.length-8}</b>`:''}`;
    const insertedAt=full.findIndex(item=>item.id===state.card?.id),items=[],gaps=[];
    shown.forEach((card,index)=>{
      const gapIndex=start+index;
      const gapVotes=revealing?answersForGap(gapIndex):answersForGap(gapIndex),correct=state.correctGaps?.includes(gapIndex),onCard=landed&&card.id===state.card?.id?players.filter(player=>answers[player.id]?.correctGap):[];
      const classes=`tv-timeline-card${(revealing||landed)&&card.id===state.card?.id?' is-new':''}${onCard.length?' is-hit':''}${landed&&card.id===state.card?.id&&!onCard.length?' is-no-hit':''}`;
      items.push(`<article class="${classes}" data-card-id="${escapeHtml(card.id)}"><time>${Number(card.year)}</time><span>${escapeHtml(timelineText(card,language))}</span>${onCard.length?`<div class="tv-timeline-card-votes">${packVotes(onCard)}</div>`:''}</article>`);
      gaps.push(`<div class="tv-timeline-gap ${correct?'is-correct':''}" style="--gap-position:${(index/(shown.length||1))*100}%"><i>${start+index+1}</i><span class="tv-timeline-votes">${revealing?packVotes(gapVotes):landed?packVotes(gapVotes):''}</span></div>`);
    });
    const endGap=start+shown.length;
    gaps.push(`<div class="tv-timeline-gap ${state.correctGaps?.includes(endGap)?'is-correct':''}" style="--gap-position:100%"><i>${endGap+1}</i><span class="tv-timeline-votes">${packVotes(answersForGap(endGap))}</span></div>`);
    $('#tv-timeline-track').style.setProperty('--card-count',String(shown.length||1));
    const desiredTrackWidth=shown.length<=7?shown.length*330+(shown.length-1)*12:1776;
    $('#tv-timeline-track').style.width=`${Math.max(0,Math.min(1776,window.innerWidth-144,desiredTrackWidth))}px`;
    $('#tv-timeline-track').innerHTML=`${start>0?'<span class="tv-timeline-ellipsis is-start">…</span>':''}${items.join('')}${start+shown.length<total?'<span class="tv-timeline-ellipsis is-end">…</span>':''}${gaps.join('')}`;
    const axis=$('#tv-timeline-minimap'),points=$('#tv-timeline-points');
    axis.classList.toggle('is-year-axis',revealVisible);
    if(revealVisible){
      axis.innerHTML=timelineYearAxis(answers,players,Number(state.card?.year)||0,language,playerColor);
    }else{
      axis.innerHTML='<span id="tv-timeline-range-label"></span><div><i id="tv-timeline-range-window"></i><b id="tv-timeline-range-marker"></b></div>';
      $('#tv-timeline-range-label').textContent=total>13?`${first} — ${last}`:'';
      const rangeWindow=$('#tv-timeline-range-window'),rangeMarker=$('#tv-timeline-range-marker');
      const from=total>1?window.QJTimelineLive.rangePosition(shown[0]?.year||first,first,last):0,to=total>1?window.QJTimelineLive.rangePosition(shown.at(-1)?.year||last,first,last):1;
      rangeWindow.style.left=`${from*100}%`;rangeWindow.style.width=`${Math.max(2,(to-from)*100)}%`;
      rangeMarker.hidden=question;rangeMarker.style.left=`${window.QJTimelineLive.rangePosition(focusYear,first,last)*100}%`;
    }
    points.hidden=!revealVisible;points.classList.toggle('many-players',players.length>8);
    const answeredWithRightGap=players.filter(player=>answers[player.id]?.correctGap).length,noHit=$('#tv-timeline-no-hit');
    noHit.hidden=!revealVisible||answeredWithRightGap>0;
    noHit.textContent=language==='en'?'No one placed the event in a correct gap this round. Here is where it belongs.':'Ingen ramte det rigtige hul denne runde. Her kan I se, hvor kortet hører til.';
    const explanation=$('#tv-timeline-explanation'),source=$('#tv-timeline-source'),explanationText=language==='en'?(state.card?.explanation_en||state.card?.explanation||''):(state.card?.explanation||'');
    explanation.hidden=!revealVisible||!explanationText;explanation.textContent=explanationText;
    let sourceLabel='';try{sourceLabel=new URL(state.card?.source_url).hostname.replace(/^www\./,'');}catch{}
    source.hidden=!revealVisible||!sourceLabel;source.textContent=sourceLabel?`${language==='en'?'Source':'Kilde'}: ${sourceLabel}`:'';
    const roundPoints=$('#tv-timeline-points');
    roundPoints.innerHTML=revealVisible?`<h2>${language==='en'?'POINTS THIS ROUND':'POINT I RUNDE'}</h2><div class="tv-timeline-point-list">${players.map(player=>{const answer=answers[player.id],gain=Number(state.gained?.[player.id]??answer?.points)||0;let reason=language==='en'?'No answer':'Intet svar';if(answer){const gap=answer.correctGap?(language==='en'?'Correct gap':'Rigtigt hul'):(language==='en'?'Wrong gap':'Forkert hul');const error=Math.abs(Number(answer.yearError)||0),year=error===0?(language==='en'?'exact year':'præcist årstal'):language==='en'?`${error} years off`:`${error} år fra`;reason=`${gap} · ${year}`;}return `<div class="tv-timeline-point-row"><i style="--player-color:${playerColor(player)}">${escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i><span><b>${escapeHtml(player.name||'Guest')}</b><small>${reason}</small></span><strong>${gain?`+${gain}`:'0'}</strong></div>`;}).join('')}</div>`:'';
    const next=$('#tv-timeline-next'),advance=$('#tv-timeline-advance');next.hidden=!question&&!revealVisible;advance.hidden=!question&&!revealVisible;advance.textContent=question?(language==='en'?'Reveal answers now':'Vis svar nu'):(language==='en'?'Skip to next round':'Gå til næste runde');advance.onclick=()=>channel?.send({type:'broadcast',event:'display-timeline-advance-request',payload:{}});
    if(question){$('#tv-timeline-next-label').textContent=language==='en'?'Waiting for everyone to answer':'Venter på at alle svarer';$('#tv-timeline-next-progress').style.width='0%';clearInterval(timelineNextTimer);timelineNextTimer=null;}
    if(revealVisible){const remaining=Math.max(0,Number(state.nextAt)-Date.now()),seconds=Math.ceil(remaining/1000);$('#tv-timeline-next-label').textContent=language==='en'?`Next round in ${seconds} sec.`:`Næste runde om ${seconds} sek.`;$('#tv-timeline-next-progress').style.width=`${Math.max(0,Math.min(100,(1-remaining/7000)*100))}%`;clearInterval(timelineNextTimer);timelineNextTimer=setInterval(()=>{const left=Math.max(0,Number(state.nextAt)-Date.now()),secs=Math.ceil(left/1000);$('#tv-timeline-next-label').textContent=language==='en'?`Next round in ${secs} sec.`:`Næste runde om ${secs} sek.`;$('#tv-timeline-next-progress').style.width=`${Math.max(0,Math.min(100,(1-left/7000)*100))}%`;if(!left){clearInterval(timelineNextTimer);timelineNextTimer=null;}},200);}
    const answered=new Set(state.answeredIds||Object.keys(answers));
    $('#tv-timeline-players').innerHTML=players.map((player,index)=>{const done=answered.has(player.id),color=playerColors[index%playerColors.length],points=state.gained?.[player.id];return `<div class="tv-timeline-player ${done?'is-answered':''}" style="--player-color:${color}"><i>${done?'✓':escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i><b>${escapeHtml(player.name||'Guest')}</b><small>${final||revealing?`${Number(player.score)||0} ${language==='en'?'points':'point'}`:done?(language==='en'?'Answered':'Har svaret'):''}${revealing&&points?` · +${points}`:''}</small></div>`;}).join('');
    const finalPanel=$('#tv-timeline-final');
    finalPanel.hidden=!final;
    if(final)finalPanel.innerHTML=`<h2>${language==='en'?'Final standings':'Endelig stilling'}</h2><ol>${(state.ranking||[]).map(player=>`<li><span>${escapeHtml(player.name)}<small>${Number(player.yearError)||0} ${language==='en'?'years off':'års afvigelse'}</small></span><b>${Number(player.score)||0}</b></li>`).join('')}</ol>`;
    if(question){clearTimelineTimers();clearInterval(timelineProgressTimer);timelineProgressTimer=null;$('#tv-timeline-timer').textContent='';}
    else {clearInterval(timelineProgressTimer);timelineProgressTimer=null;$('#tv-timeline-timer').textContent='';}
    if(revealing){
      const key=`${state.round}:${state.card?.id}`;
      if(timelineDisplayKey!==key){timelineDisplayKey=key;clearTimelineTimers();timelineFrame++;
        const sequence=timelineFrame,answerCount=players.length;
        timelineTimers.push(setTimeout(() => {
          if (sequence !== timelineFrame) return;
          const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.QJTimelineLive.animateNumber(year, Number(state.card?.year), {
            duration: 1100,
            reducedMotion: reduced,
            format: value => value.toLocaleString(language === 'en' ? 'en-US' : 'da-DK'),
          }).then(() => {
            if (sequence !== timelineFrame) return;
            const landedState={ ...state, phase: 'timeline-landed' };
            renderTimeline({ ...data, state: landedState }, landedState);
          });
        }, Math.max(0, (answerCount - 1) * 120 + 450)));
      }
    }else if(landed){
      timelineDisplayKey=displayKey;
      if(animateInsert&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const cards=[...$('#tv-timeline-track').querySelectorAll('.tv-timeline-card')];
        for(const element of cards){
          const target=element.getBoundingClientRect(),before=beforeCards.get(element.dataset.cardId);
          const dx=before?before.left-target.left:(flipOrigin.left+flipOrigin.width/2-(target.left+target.width/2));
          const dy=before?before.top-target.top:(flipOrigin.top+flipOrigin.height/2-(target.top+target.height/2));
          element.style.transition='none';element.style.transform=`translate(${dx}px,${dy}px)${before?'':' scale(.72)'}`;
          if(!before)element.style.zIndex='4';
          requestAnimationFrame(()=>requestAnimationFrame(()=>{element.style.transition='transform 750ms cubic-bezier(.2,.9,.25,1), width .5s, box-shadow .4s';element.style.transform='';setTimeout(()=>{element.style.zIndex='';element.style.transition='';},800);}));
        }
      }
      timelineLandedKey=displayKey;
    }
  }
  const pending=[];
  function makeQr(){
    if(typeof QRCode!=='function'){
      if(window.__qjQrLoading)return;
      window.__qjQrLoading=true;
      loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js').then(makeQr).catch(()=>{});
      return;
    }
    new QRCode($('#tv-control-qr'),{text:controllerUrl.href,width:220,height:220,colorDark:'#17205A',colorLight:'#ffffff'});
    new QRCode($('#tv-player-qr'),{text:playerUrl.href,width:300,height:300,colorDark:'#17205A',colorLight:'#ffffff'});
    qrReady=true;
  }
  function setTvMode(enabled,automatic=false){
    tvMode=!!enabled;
    if(!automatic)manualTvMode=true;
    els.mode.textContent=tvMode?'TV-tilstand: til':'TV-tilstand: fra';
    els.mode.classList.toggle('tv-mode-on',tvMode);
    els.scoreboard.contentWindow?.postMessage({type:'quizjagten-tv-mode',enabled:tvMode},location.origin);
  }
  function renderLobbyPlayers(players=[]){
    const active=new Set();
    players.forEach((player,index)=>{
      const id=String(player.id||index);active.add(id);
      let pill=lobbyPlayers.get(id);
      if(!pill){pill=document.createElement('article');pill.className='tv-player-bubble';pill.dataset.playerId=id;pill.style.setProperty('--player-color',playerColors[index%playerColors.length]);lobbyPlayers.set(id,pill);els.players.append(pill);if(soundEnabled)playPlop();}
      const en=document.documentElement.lang==='en';pill.classList.toggle('is-offline',!player.online);pill.innerHTML=`<i aria-hidden="true">${animals[index%animals.length]}</i><span><b>${escapeHtml(player.name||'Gæst')}</b><small>${player.language==='en'?'EN':'DA'} · ${player.online?(en?'Connected':'Tilsluttet'):(en?'Connection lost':'Mangler forbindelse')}</small></span><button type="button" class="tv-remove-player" aria-label="${en?'Remove':'Fjern'} ${escapeHtml(player.name||'player')}" title="${en?'Remove player':'Fjern spiller'}">×</button>`;
      pill.querySelector('.tv-remove-player').onclick=()=>{if(!confirm(en?`Remove ${player.name||'this player'} from the lobby?`:`Fjern ${player.name||'spilleren'} fra lobbyen?`))return;channel?.send({type:'broadcast',event:'display-remove-request',payload:{id}});};
    });
    for(const [id,pill] of lobbyPlayers)if(!active.has(id)){pill.remove();lobbyPlayers.delete(id);}
  }
  function setLobbyTexts(data){const en=data.language==='en',settings=data.settings||{},timeline=settings.gameType==='timeline',game=en?(timeline?'Timeline':'quiz'):(timeline?'Tidslinjen':'quizzen');$('#tv-lobby-instruction').textContent=en?'Scan the code — or go to':'Scan koden – eller gå ind på';$('#tv-lobby-code-label').textContent=en?'and enter':'og tast koden';$('#tv-lobby-title').textContent=en?'Players':'Spillere';$('#tv-lobby-status').textContent=data.connected?(en?'Everyone is connected':'Alle er forbundet'):(en?'Waiting for players':'Venter på spillere');$('#tv-lobby-start').textContent=en?`Start ${game}`:`Start ${game}`;$('#tv-lobby-start-hint').textContent=en?'Press space to start':'Tryk mellemrum for at starte';$('#tv-lobby-start').disabled=!data.connected||!!data.state?.timelineNotReady;}
  function playPlop(){try{if(!tvAudio)return;const now=tvAudio.currentTime,osc=tvAudio.createOscillator(),gain=tvAudio.createGain();osc.type='sine';osc.frequency.setValueAtTime(320,now);osc.frequency.exponentialRampToValueAtTime(620,now+.12);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.075,now+.018);gain.gain.exponentialRampToValueAtTime(.0001,now+.17);osc.connect(gain);gain.connect(tvAudio.destination);osc.start(now);osc.stop(now+.18);}catch{}}
  function updateSoundLabel(){const english=document.documentElement.lang==='en';$('#tv-sound').textContent=english?`Sound: ${soundEnabled?'on':'off'}`:`Lyd: ${soundEnabled?'til':'fra'}`;}
  els.mode.onclick=()=>setTvMode(!tvMode);
  $('#tv-sound').onclick=()=>{soundEnabled=!soundEnabled;updateSoundLabel();if(soundEnabled){try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(AudioContext){tvAudio=tvAudio||new AudioContext();tvAudio.resume().catch(()=>{});}}catch{}}};
  $('#tv-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('#tv-fullscreen').textContent='Fuld skærm understøttes ikke';}};
  $('#tv-lobby-start').onclick=()=>channel?.send({type:'broadcast',event:'display-start-request',payload:{}});
  document.addEventListener('keydown',event=>{if(event.code!=='Space'||event.target?.tagName==='BUTTON')return;if(!els.lobby.hidden){event.preventDefault();if(!$('#tv-lobby-start').disabled)$('#tv-lobby-start').click();}else if(!els.timelineRules.hidden){event.preventDefault();$('#tv-rules-start')?.click();}else if(!els.timeline.hidden&&['question','reveal'].includes(els.timeline.dataset.phase)){event.preventDefault();channel?.send({type:'broadcast',event:'display-timeline-advance-request',payload:{}});}});
  let wakeLock=null;async function requestWakeLock(){try{if('wakeLock'in navigator)wakeLock=await navigator.wakeLock.request('screen');}catch{}}document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')requestWakeLock();});requestWakeLock();
  els.scoreboard.src='scoreboard.html?embed=1&v=23';
  els.scoreboard.addEventListener('load',()=>{els.scoreboard.contentWindow.postMessage({type:'quizjagten-sync'},location.origin);if(manualTvMode)els.scoreboard.contentWindow.postMessage({type:'quizjagten-tv-mode',enabled:tvMode},location.origin);});
  window.addEventListener('message',event=>{
    if(event.source!==els.scoreboard.contentWindow||event.origin!==location.origin)return;
    if(event.data?.type==='quizjagten-ready'){boardReady=true;while(pending.length)els.scoreboard.contentWindow.postMessage(pending.shift(),location.origin);}
    if(event.data?.type==='quizjagten-tv-mode-auto'&&!manualTvMode)setTvMode(!!event.data.enabled,true);
  });
  function sendToBoard(message){if(!els.scoreboard.contentWindow)return;const localized={...message};if(message.language)document.documentElement.lang=message.language;if(boardReady)els.scoreboard.contentWindow.postMessage(localized,location.origin);else{pending.push(localized);if(pending.length>20)pending.splice(0,pending.length-20);}}
  function renderState(data){
    const state=data?.state||{},phase=state.phase||'lobby';
    els.nextGame.hidden=true;
    if(data?.language){document.documentElement.lang=data.language;updateSoundLabel();}
    paired=true;clearInterval(helloTimer);els.pair.hidden=true;els.state.classList.remove('tv-error');
    if(phase==='lobby'){
      els.timeline.hidden=true;els.scoreboard.hidden=false;
      const english=data.language==='en';setLobbyTexts(data);$('#tv-mode').title=english?'Turns on automatically when frame rate is low':'Aktiveres automatisk ved lav billedhastighed';$('#tv-fullscreen').textContent=english?'Fullscreen':'Fuld skærm';
      const settings=data.settings||{},timeline=settings.gameType==='timeline',game=timeline?(data.language==='en'?'Timeline':'Tidslinjen'):'Quiz';els.state.textContent=`${game} · ${settings.rounds||0} ${data.language==='en'?'rounds':'runder'}${timeline?` · ${data.language==='en'?'no time limit':'uden tidsgrænse'}`:` · ${settings.seconds||20} ${data.language==='en'?'sec.':'sek.'}`}`;
      els.lobby.hidden=false;els.stage.hidden=false;$('#tv-player-count').textContent=data.language==='en'?`${data.connected||0} of ${data.total||0} connected`:`${data.connected||0} af ${data.total||0} tilsluttet`;
      renderLobbyPlayers(data.players||[]);sendToBoard({type:'quizjagten-lobby',players:data.players||[],language:data.language});
      if(!qrReady)makeQr();return;
    }
    els.lobby.hidden=true;els.stage.hidden=false;
    if(phase==='evening-summary'){
      els.timeline.hidden=true;els.scoreboard.hidden=true;els.intro.hidden=true;els.podium.hidden=true;els.nextGame.hidden=false;
      const en=data.language==='en',evening=state.evening||{},totals=Object.values(evening.totals||{}).sort((a,b)=>b.points-a.points),fastest=evening.fastest,streak=evening.longestStreak,exact=Object.values(evening.exactYears||{}).sort((a,b)=>b.count-a.count)[0],miss=evening.closestMiss;
      els.nextGame.innerHTML=`<p>${en?'GAME NIGHT':'SPILLEAFTEN'}</p><h1>${en?'Evening overview':'Aftensoversigt'}</h1><span>${evening.gamesPlayed||0} ${en?'games completed':'spil gennemført'}</span><ol>${totals.map(player=>`<li>${escapeHtml(player.name)}<b>${Number(player.points)||0}</b></li>`).join('')}</ol><div class="tv-evening-highlights"><span>${en?'Fastest':'Hurtigst'}: ${fastest?`${escapeHtml(fastest.name)} · ${(fastest.ms/1000).toFixed(2)} s`:'–'}</span><span>${en?'Longest streak':'Længste stime'}: ${streak?`${escapeHtml(streak.name)} · ${streak.count}`:'–'}</span><span>${en?'Exact years':'Præcise årstal'}: ${exact?`${escapeHtml(exact.name)} · ${exact.count}`:'–'}</span><span>${en?'Closest miss':'Tættest på'}: ${miss?`${escapeHtml(miss.name)} · ${miss.error} ${en?'years':'år'}`:'–'}</span></div>`;
      els.state.textContent=en?'Evening overview':'Aftensoversigt';return;
    }
    if(phase==='next-game'){
      els.timeline.hidden=true;els.scoreboard.hidden=true;els.intro.hidden=true;els.podium.hidden=true;els.nextGame.hidden=false;
      const en=data.language==='en';els.nextGame.innerHTML=`<p>${en?'SAME ROOM':'SAMME RUM'}</p><h1>${en?'Choose the next game':'Vælg næste spil'}</h1><span>${en?'Players keep their names and stay connected.':'Spillerne beholder deres navne og bliver i rummet.'}</span>`;
      els.state.textContent=en?'Choosing next game':'Vælger næste spil';return;
    }
    if(state.gameType==='timeline'&&phase==='timeline-rules'){
      els.timeline.hidden=false;els.scoreboard.hidden=true;els.intro.hidden=true;els.podium.hidden=true;els.timelineRules.hidden=false;
      const en=data.language==='en',auto=!!data.settings?.autoNext;els.timelineRules.innerHTML=`<p>${en?'TIMELINE · 10 ROUNDS':'TIDSLINJEN · 10 RUNDER'}</p><h1>${en?'How to play':'Sådan spiller I'}</h1><div class="tv-rule-steps"><article><i>⌖</i><b>1</b><h2>${en?'Choose a gap':'Vælg hul'}</h2><p>${en?'Place the event in the timeline.':'Placér begivenheden på tidslinjen.'}</p></article><article><i>↗</i><b>2</b><h2>${en?'Guess the year':'Gæt årstal'}</h2><p>${en?'Estimate when it happened.':'Gæt, hvornår det skete.'}</p></article><article><i>✦</i><b>3</b><h2>${en?'Up to 1,000 points':'Op til 1.000 point'}</h2><p>${en?'500 for the gap, up to 500 for the year.':'500 for hullet og op til 500 for årstallet.'}</p></article></div><button class="tv-rules-start" id="tv-rules-start">${en?'Start round 1':'Start runde 1'}</button><small>${auto?(en?'Starting in 8 seconds':'Starter om 8 sekunder'):(en?'Host can start on their phone':'Værten kan starte fra sin telefon')}</small>`;$('#tv-rules-start').onclick=()=>channel?.send({type:'broadcast',event:'display-start-request',payload:{}});
      els.state.textContent=en?'Timeline rules':'Regler · Tidslinjen';return;
    }
    if(state.gameType==='timeline'&&(['timeline-question','timeline-reveal','timeline-landed'].includes(phase)||(phase==='end'&&Array.isArray(state.ranking)))){
      els.intro.hidden=true;els.podium.hidden=true;
      els.state.textContent=phase==='end'?(data.language==='en'?'Timeline complete':'Tidslinjen er færdig'):(data.language==='en'?'Timeline':'Tidslinjen');
      renderTimeline(data,state);return;
    }
    clearTimelineTimers();clearInterval(timelineProgressTimer);timelineProgressTimer=null;timelineDisplayKey='';
    els.timeline.hidden=true;els.scoreboard.hidden=false;
    if(phase==='intro'){
      const english=data.language==='en';
      els.state.textContent=english?'Get ready':'Gør jer klar';els.intro.hidden=false;els.podium.hidden=true;
      $('#tv-intro-kicker').textContent=english?'GET READY':'GØR JER KLAR';
      $('#tv-intro-number').textContent=data.language==='en'?`Question ${(state.qi||0)+1} of ${state.total||''}`:`Spørgsmål ${(state.qi||0)+1} af ${state.total||''}`;
      $('#tv-intro-topic').textContent=state.category||'';$('#tv-intro-level').textContent=state.difficulty||'';$('#tv-intro-countdown').textContent=String(Math.max(1,Number(state.countdown)||3));return;
    }
    els.intro.hidden=true;
    if(phase==='podium'){
      els.podium.hidden=false;els.state.textContent=data.language==='en'?'Final podium':'Podiet';
      $('#tv-podium-place').textContent=`${state.place}. ${data.language==='en'?'place':'plads'}`;$('#tv-podium-name').textContent=state.name||'';$('#tv-podium-score').textContent=`${Number(state.score)||0} ${data.language==='en'?'points':'point'}`;return;
    }
    els.podium.hidden=true;
    if(phase==='end'){els.state.textContent=data.language==='en'?'Final standings':'Endelig stilling';return;}
    if(phase==='q'){els.state.textContent=data.language==='en'?`Question ${(state.qi||0)+1} of ${state.total||''}`:`Spørgsmål ${(state.qi||0)+1} af ${state.total||''}`;return;}
    if(phase==='reveal'){els.state.textContent=data.language==='en'?'Answer revealed':'Svar afsløret';return;}
    els.state.textContent=data.language==='en'?'Live game':'Livequiz';
  }
  async function connect(){
    if(window.QJLocalTransport?.enabled){
      tvClient=window.QJLocalTransport.createClient();
      channel=tvClient.channel('quiz-'+code,{config:{broadcast:{self:false},presence:{key:'display'}}});
      channel.on('broadcast',{event:'display-state'},({payload}={})=>renderState(payload));
      channel.on('broadcast',{event:'display-remove-request'},({payload}={})=>{if(payload?.id)channel.send({type:'broadcast',event:'remove-player',payload:{id:payload.id}});});
      channel.on('broadcast',{event:'display'},({payload}={})=>{if(payload)sendToBoard(payload?.type==='quizjagten-view-mode'?{...payload,mode:'graphic'}:payload);});
      await channel.subscribe(); await channel.track({role:'display'});
      const sayHello=()=>channel.send({type:'broadcast',event:'display-hello',payload:{role:'display'}});
      sayHello();helloTimer=setInterval(()=>{if(!paired)sayHello();},2500);return;
    }
    if(!config.SUPABASE_URL||!config.SUPABASE_ANON_KEY){els.state.textContent='Supabase er ikke sat op';els.state.classList.add('tv-error');return;}
    if(!window.supabase?.createClient){try{await loadExternalScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js');}catch{}}
    if(!window.supabase?.createClient){els.state.textContent='Supabase-klienten kunne ikke indlæses';els.state.classList.add('tv-error');return;}
    tvClient=window.supabase.createClient(config.SUPABASE_URL,config.SUPABASE_ANON_KEY);
    channel=tvClient.channel('quiz-'+code,{config:{broadcast:{self:false},presence:{key:'display'}}});
    channel.on('broadcast',{event:'display-state'},({payload}={})=>renderState(payload));
    channel.on('broadcast',{event:'display-remove-request'},({payload}={})=>{if(payload?.id)channel.send({type:'broadcast',event:'remove-player',payload:{id:payload.id}});});
    channel.on('broadcast',{event:'display'},({payload}={})=>{if(payload)sendToBoard(payload?.type==='quizjagten-view-mode'?{...payload,mode:'graphic'}:payload);});
    await new Promise((resolve,reject)=>channel.subscribe(async status=>{
      if(status==='SUBSCRIBED'){
        await channel.track({role:'display'});resolve();
        const sayHello=()=>channel.send({type:'broadcast',event:'display-hello',payload:{role:'display'}});
        sayHello();helloTimer=setInterval(()=>{if(!paired)sayHello();},2500);
      }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){els.state.textContent='Kunne ikke oprette TV-forbindelse';els.state.classList.add('tv-error');reject(new Error(status));}
    }));
  }
  function timelineFixturePayload(fixture, common, demoName) {
    const sourcePlayers = fixture.roundScores || common.players || [];
    const players = sourcePlayers.map((player, index) => ({
      id: `fixture-player-${index + 1}`,
      name: player.name,
      score: Number(player.score) || 0,
      language: player.language || 'da',
      online: player.answered !== false,
    }));
    const currentIndex = Number.isInteger(fixture.newCardIndex) ? fixture.newCardIndex : 0;
    const cards = (fixture.revealCards || fixture.lineCards || fixture.startCards || common.startCards || []).map((card, index) => ({
      id: `fixture-card-${index + 1}`,
      year: Number(card.year),
      event: card.event,
      category: fixture.category || 'Historie',
      region: 'dk',
    }));
    const reveal = demoName.startsWith('tl-tv-reveal');
    let card;
    let timeline = cards;
    let priorTimeline = cards;
    if (reveal) {
      card = cards[currentIndex] || { id: 'fixture-new-card', year: fixture.year, event: fixture.event };
      card = { ...card, id: 'fixture-new-card', year: Number(fixture.year), event: fixture.event, explanation: fixture.explanation, source_url: `https://${fixture.sourceLabel || 'example.org'}` };
      timeline = [...cards];
      timeline[currentIndex] = card;
      priorTimeline = timeline.filter(item => item.id !== card.id);
    } else {
      card = { id: 'fixture-new-card', year: demoName.endsWith('-13') ? 1849 : 2019, event: fixture.event, category: fixture.category, region: 'dk' };
    }
    const answersByPlayer = {};
    const gained = {};
    (fixture.roundScores || []).forEach((answer, index) => {
      const id = players[index]?.id;
      if (!id) return;
      if (answer.answered) answersByPlayer[id] = {
        gap: Number(answer.gap),
        year: Number(answer.yearGuess),
        correctGap: !!answer.correctGap,
        yearError: Number(answer.yearError) || 0,
        points: Number(answer.points) || 0,
      };
      gained[id] = Number(answer.points) || 0;
    });
    return {
      language: 'da', connected: players.length, total: players.length, players,
      settings: { gameType: 'timeline', rounds: fixture.total || 10, autoNext: !!fixture.autoNext },
      state: {
        gameType: 'timeline', phase: reveal ? 'timeline-reveal' : 'timeline-question',
        round: fixture.round || 1, total: fixture.total || 10, card, timeline, priorTimeline,
        answersByPlayer, gained, correctGaps: fixture.correctGaps || (reveal ? [currentIndex] : []),
        answeredIds: Object.keys(answersByPlayer), nextAt: Date.now() + (Number(fixture.nextSeconds) || 6) * 1000,
        ranking: [],
      },
    };
  }
  async function renderFixture(demoName) {
    const response = await fetch(`tools/fixtures/${encodeURIComponent(demoName)}.json`, { cache: 'no-store' });
    const commonResponse = await fetch('tools/fixtures/common.json', { cache: 'no-store' });
    if (!response.ok || !commonResponse.ok) throw new Error('TV demo fixture could not be loaded');
    const [fixture, common] = await Promise.all([response.json(), commonResponse.json()]);
    const isTimelineTv = demoName.startsWith('tl-tv-');
    if (demoName.startsWith('quiz-tv-')) {
      els.pair.hidden = true;
      els.lobby.hidden = true;
      els.stage.hidden = false;
      els.scoreboard.hidden = false;
      document.documentElement.lang = 'da';
      if (demoName === 'quiz-tv-intro') {
        els.intro.hidden = false;
        els.podium.hidden = true;
        els.state.textContent = 'Gør jer klar';
        $('#tv-intro-kicker').textContent = 'GØR JER KLAR';
        $('#tv-intro-number').textContent = 'Spørgsmål 3 af 15';
        $('#tv-intro-topic').textContent = 'Historie';
        $('#tv-intro-level').textContent = 'Middel';
        $('#tv-intro-countdown').textContent = '3';
        document.documentElement.dataset.fixtureReady = 'true';
        return;
      }
      const fixturePlayers = common.players.map((player, index) => ({ ...player, id: `fixture-player-${index + 1}`, score: index < fixture.answered ? 200 * (fixture.answered - index) : 0 }));
      els.state.textContent = demoName === 'quiz-tv-reveal' ? `Spørgsmål ${fixture.round} · Afsløring` : `Spørgsmål ${fixture.round} af ${fixture.total}`;
      sendToBoard({ type: 'quizjagten-view-mode', mode: 'graphic' });
      sendToBoard({ type: 'quizjagten-question', round: fixture.round, total: fixture.total, text: fixture.question, category: fixture.category, options: fixture.answers, deadline: Date.now() + (fixture.seconds || 20) * 1000, seconds: fixture.seconds || 20, concept: 'bubbles', players: fixturePlayers });
      if (demoName === 'quiz-tv-reveal') {
        sendToBoard({ type: 'quizjagten-answer-status', players: fixturePlayers.map((player, index) => ({ id: player.id, answered: index < 4 })) });
        sendToBoard({ type: 'quizjagten-round', round: fixture.round, total: fixture.total, question: fixture.question, category: fixture.category, explanation: fixture.explanation, options: fixture.answers, correct: fixture.correctIndex, counts: [0, 3, 1, 0], fastest: { name: 'Sofie' }, nextIn: 4, players: fixturePlayers.map((player, index) => ({ ...player, from: player.score, score: player.score + (index === 1 ? 500 : index === 0 ? 300 : 0), gain: index === 1 ? 500 : index === 0 ? 300 : 0, answered: index < 4, correct: index === 1 })) });
      }
      document.documentElement.dataset.fixtureReady = 'true';
      return;
    }
    let payload;
    if (isTimelineTv) payload = timelineFixturePayload(fixture, common, demoName);
    else if (demoName.startsWith('lobby-tv')) {
      const roster = demoName === 'lobby-tv-empty' ? [] : demoName === 'lobby-tv-12' ? Array.from({ length: 12 }, (_, index) => ({ ...common.players[index % common.players.length], id: `fixture-player-${index + 1}`, online: true })) : common.players.slice(0, 3).map((player, index) => ({ ...player, id: `fixture-player-${index + 1}`, online: true }));
      payload = { language: 'da', connected: roster.length, total: roster.length, players: roster, settings: { gameType: 'timeline', rounds: 10 }, state: { phase: 'lobby' } };
    } else {
      payload = { language: 'da', connected: 3, total: 3, players: common.players.slice(0, 3), settings: { gameType: 'timeline', rounds: 10 }, state: { gameType: 'timeline', phase: 'timeline-rules' } };
    }
    renderState(payload);
    document.documentElement.dataset.fixtureReady = 'true';
  }
  window.addEventListener('pagehide',()=>{clearInterval(helloTimer);if(channel)tvClient?.removeChannel(channel);});
  const demoName = query.get('demo');
  const tvDemo = query.get('dev') === '1' && ['lobby-tv', 'lobby-tv-12', 'lobby-tv-empty', 'rules-tl'].includes(demoName) || query.get('dev') === '1' && (demoName?.startsWith('tl-tv-') || demoName?.startsWith('quiz-tv-'));
  if (tvDemo) renderFixture(demoName).catch(error => { els.state.textContent = error.message; els.state.classList.add('tv-error'); });
  else { makeQr(); connect().catch(()=>{}); }
})();
