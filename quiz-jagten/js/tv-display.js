'use strict';

(() => {
  const config=window.QUIZ_CONFIG||{},query=new URLSearchParams(location.search);
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ';
  const randomCode=()=>Array.from({length:4},()=>alphabet[crypto.getRandomValues(new Uint32Array(1))[0]%alphabet.length]).join('');
  const code=(query.get('code')||randomCode()).toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
  const $=selector=>document.querySelector(selector);
  const els={state:$('#tv-state'),pair:$('#tv-pair'),lobby:$('#tv-lobby'),stage:$('#tv-stage'),scoreboard:$('#tv-scoreboard'),timeline:$('#tv-timeline'),timelineRules:$('#tv-timeline-rules'),nextGame:$('#tv-next-game'),intro:$('#tv-intro'),podium:$('#tv-podium'),mode:$('#tv-mode'),players:$('#tv-player-bubbles')};
  const rootUrl=new URL('index.html',location.href);
  const controllerUrl=new URL(rootUrl);controllerUrl.searchParams.set('styr',code);
  const playerUrl=new URL(rootUrl);playerUrl.searchParams.set('rum',code);
  $('#tv-code').textContent=code;$('#tv-control-link').href=controllerUrl.href;$('#tv-control-link').textContent=controllerUrl.href;
  $('#tv-room-code').textContent=code;
  if(!query.has('code')){const url=new URL(location.href);url.searchParams.set('code',code);history.replaceState(null,'',url.href);}

  let qrReady=false,boardReady=false,channel=null,helloTimer=null,paired=false,manualTvMode=false,tvMode=false,soundEnabled=false,tvAudio=null;
  const lobbyPlayers=new Map(),playerColors=['#ff4d6d','#4dabff','#ffd23f','#3ddc97','#b388ff','#ff8c42','#00e5ff','#ff6ec7'];
  let timelineFrame=0,timelineTimers=[],timelineDisplayKey='',timelineLandedKey='',timelineProgressTimer=null;
  const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const timelineText=(card,language)=>language==='en'?(card?.event_en||card?.event||''):(card?.event||'');
  const clearTimelineTimers=()=>{timelineTimers.forEach(clearTimeout);timelineTimers=[];};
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
    const round=$('#tv-timeline-round');
    round.textContent=final?(language==='en'?'Final standings':'Endelig stilling'):`${language==='en'?'TIMELINE':'TIDSLINJEN'} · ${language==='en'?'Round':'Runde'} ${state.round||0} ${language==='en'?'of':'af'} ${state.total||10}`;
    $('#tv-timeline-dots').innerHTML=Array.from({length:Number(state.total)||10},(_,index)=>`<i class="${index<(Number(state.round)||0)?'is-active':''}"></i>`).join('');
    $('#tv-timeline-category').textContent=state.card?.category||'';
    $('#tv-timeline-event').textContent=timelineText(state.card,language);
    $('#tv-timeline-prompt').textContent=final?(language==='en'?'Game complete':'Spillet er færdigt'):(revealing||landed?'':language==='en'?'When did this happen? Place it on the timeline.':'Hvornår skete det? Placér begivenheden på tidslinjen.');
    const year=$('#tv-timeline-year');
    if(question){year.hidden=true;year.textContent='';}
    else if(revealing||landed){year.hidden=false;if(revealing){year.textContent='0';year.dataset.value='0';}else year.textContent=String(state.card?.year||'');}
    const full=state.timeline||[];
    const focusId=question?full[Math.floor(full.length/2)]?.id:state.card?.id;
    let focusYear=Number(state.card?.year);
    if(!Number.isFinite(focusYear)&&full.length)focusYear=full[Math.floor(full.length/2)].year;
    const windowResult=window.QJTimelineLive?.visibleWindow(full,focusId,13)||{cards:full.slice(0,13),start:0,total:full.length};
    const shown=windowResult.cards||[],start=windowResult.start||0,total=full.length;
    const first=full[0]?.year||0,last=full.at(-1)?.year||first;
    $('#tv-timeline-range-label').textContent=total>13?`${first} — ${last}`:'';
    const rangeWindow=$('#tv-timeline-range-window'),rangeMarker=$('#tv-timeline-range-marker');
    const from=total>1?window.QJTimelineLive.rangePosition(shown[0]?.year||first,first,last):0,to=total>1?window.QJTimelineLive.rangePosition(shown.at(-1)?.year||last,first,last):1;
    rangeWindow.style.left=`${from*100}%`;rangeWindow.style.width=`${Math.max(2,(to-from)*100)}%`;
    rangeMarker.hidden=question;rangeMarker.style.left=`${window.QJTimelineLive.rangePosition(focusYear,first,last)*100}%`;
    const answers=state.answersByPlayer||{},players=data.players||[],answersForGap=index=>players.filter(player=>answers[player.id]?.gap===index),playerColor=player=>{const index=players.findIndex(item=>item.id===player.id);return playerColors[Math.max(0,index)%playerColors.length];};
    const items=[],gaps=[];
    shown.forEach((card,index)=>{
      const gapIndex=start+index;
      const votes=revealing?answersForGap(gapIndex).map((player,voteIndex)=>`<i class="tv-timeline-vote" style="--player-color:${playerColor(player)};animation-delay:${voteIndex*120}ms">${escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i>`).join(''):'';
      const correct=revealing&&state.correctGaps?.includes(gapIndex);
      items.push(`<article class="tv-timeline-card ${(revealing||landed)&&card.id===state.card?.id?'is-new flip-in':''}"><time>${card.year}</time><span>${escapeHtml(timelineText(card,language))}</span></article>`);
      gaps.push(`<div class="tv-timeline-gap ${correct?'is-correct':''}" style="--gap-position:${(index/(shown.length||1))*100}%"><i>${start+index+1}</i><span class="tv-timeline-votes">${votes}</span></div>`);
    });
    const endGap=start+shown.length;
    const endVotes=revealing?answersForGap(endGap).map((player,voteIndex)=>`<i class="tv-timeline-vote" style="--player-color:${playerColor(player)};animation-delay:${voteIndex*120}ms">${escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i>`).join(''):'';
    gaps.push(`<div class="tv-timeline-gap ${revealing&&state.correctGaps?.includes(endGap)?'is-correct':''}" style="--gap-position:100%"><i>${endGap+1}</i><span class="tv-timeline-votes">${endVotes}</span></div>`);
    $('#tv-timeline-track').style.setProperty('--card-count',String(shown.length||1));
    const desiredTrackWidth=shown.length<=7?shown.length*330+(shown.length-1)*12:1776;
    $('#tv-timeline-track').style.width=`${Math.max(0,Math.min(1776,window.innerWidth-144,desiredTrackWidth))}px`;
    $('#tv-timeline-track').innerHTML=`${start>0?'<span class="tv-timeline-ellipsis is-start">…</span>':''}${items.join('')}${start+shown.length<total?'<span class="tv-timeline-ellipsis is-end">…</span>':''}${gaps.join('')}`;
    const answered=new Set(state.answeredIds||Object.keys(answers));
    $('#tv-timeline-players').innerHTML=players.map((player,index)=>{const done=answered.has(player.id),color=playerColors[index%playerColors.length],points=state.gained?.[player.id];return `<div class="tv-timeline-player ${done?'is-answered':''}" style="--player-color:${color}"><i>${done?'✓':escapeHtml((player.name||'?').slice(0,1).toUpperCase())}</i><b>${escapeHtml(player.name||'Guest')}</b><small>${final||revealing?`${Number(player.score)||0} ${language==='en'?'points':'point'}`:done?(language==='en'?'Answered':'Har svaret'):''}${revealing&&points?` · +${points}`:''}</small></div>`;}).join('');
    const finalPanel=$('#tv-timeline-final');
    finalPanel.hidden=!final;
    if(final)finalPanel.innerHTML=`<h2>${language==='en'?'Final standings':'Endelig stilling'}</h2><ol>${(state.ranking||[]).map(player=>`<li><span>${escapeHtml(player.name)}<small>${Number(player.yearError)||0} ${language==='en'?'years off':'års afvigelse'} · ${Math.round((Number(player.responseMs)||0)/100)/10}s</small></span><b>${Number(player.score)||0}</b></li>`).join('')}</ol>`;
    if(question){clearTimelineTimers();const duration=Math.max(1,Number(state.remaining)||20_000),deadline=performance.now()+duration;clearInterval(timelineProgressTimer);timelineProgressTimer=setInterval(()=>{const remaining=Math.max(0,deadline-performance.now()),seconds=Math.ceil(remaining/1000),ring=$('#tv-timeline-timer-ring');$('#tv-timeline-timer').textContent=String(seconds);ring.style.strokeDashoffset=String(264*(1-remaining/duration));ring.classList.toggle('is-urgent',seconds<=5);$('#tv-timeline-timebar-fill').style.transform=`scaleX(${remaining/duration})`;if(!seconds){clearInterval(timelineProgressTimer);timelineProgressTimer=null;}},200);}
    else $('#tv-timeline-timer').textContent='';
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
            renderTimeline({ ...data, state: { ...state, phase: 'timeline-landed' } });
          });
        }, Math.max(0, (answerCount - 1) * 120 + 450)));
      }
    }else if(landed){timelineDisplayKey=displayKey;timelineLandedKey=displayKey;}
  }
  const pending=[];
  function makeQr(){
    if(typeof QRCode!=='function')return;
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
      if(!pill){pill=document.createElement('span');pill.className='tv-player-bubble';pill.dataset.playerId=id;pill.style.setProperty('--player-color',playerColors[index%playerColors.length]);lobbyPlayers.set(id,pill);els.players.append(pill);if(soundEnabled)playPlop();}
      pill.textContent=player.name||'Gæst';
    });
    for(const [id,pill] of lobbyPlayers)if(!active.has(id)){pill.remove();lobbyPlayers.delete(id);}
  }
  function playPlop(){try{if(!tvAudio)return;const now=tvAudio.currentTime,osc=tvAudio.createOscillator(),gain=tvAudio.createGain();osc.type='sine';osc.frequency.setValueAtTime(320,now);osc.frequency.exponentialRampToValueAtTime(620,now+.12);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.075,now+.018);gain.gain.exponentialRampToValueAtTime(.0001,now+.17);osc.connect(gain);gain.connect(tvAudio.destination);osc.start(now);osc.stop(now+.18);}catch{}}
  function updateSoundLabel(){const english=document.documentElement.lang==='en';$('#tv-sound').textContent=english?`Sound: ${soundEnabled?'on':'off'}`:`Lyd: ${soundEnabled?'til':'fra'}`;}
  els.mode.onclick=()=>setTvMode(!tvMode);
  $('#tv-sound').onclick=()=>{soundEnabled=!soundEnabled;updateSoundLabel();if(soundEnabled){try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(AudioContext){tvAudio=tvAudio||new AudioContext();tvAudio.resume().catch(()=>{});}}catch{}}};
  $('#tv-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('#tv-fullscreen').textContent='Fuld skærm understøttes ikke';}};
  els.scoreboard.src='scoreboard.html?embed=1&v=22';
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
      const english=data.language==='en';$('#tv-lobby-title').textContent=english?'Scan to join':'Scan for at deltage';$('#tv-mode').title=english?'Turns on automatically when frame rate is low':'Aktiveres automatisk ved lav billedhastighed';$('#tv-fullscreen').textContent=english?'Fullscreen':'Fuld skærm';
      els.state.textContent=data.language==='en'?'Lobby · join with the QR code':'Lobby · scan QR-koden';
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
      const en=data.language==='en';els.timelineRules.innerHTML=`<p>${en?'TIMELINE':'TIDSLINJEN'}</p><h1>${en?'How to play':'Sådan spiller I'}</h1><ul><li>${en?'Place the event in the timeline and guess its year.':'Placér begivenheden på tidslinjen, og gæt årstallet.'}</li><li>${en?'Correct gap: 500 points. Year guess: exact +500, within 2 years +300, within 5 years +100.':'Rigtigt hul: 500 point. Årstal: præcist +500, inden for 2 år +300, inden for 5 år +100.'}</li><li>${en?'No answer: 0 points; maximum year error and 20 seconds count for tiebreaks.':'Intet svar: 0 point; størst mulig årstalsafvigelse og 20 sekunder tæller ved pointlighed.'}</li><li>${en?'Tied points: lowest total year error wins, then lowest total response time.':'Ved lige point vinder laveste samlede årstalsafvigelse, derefter laveste samlede svartid.'}</li></ul>`;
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
      els.state.textContent=data.language==='en'?'Get ready':'Gør jer klar';els.intro.hidden=false;els.podium.hidden=true;
      $('#tv-intro-number').textContent=data.language==='en'?`Question ${(state.qi||0)+1} of ${state.total||''}`:`Spørgsmål ${(state.qi||0)+1} af ${state.total||''}`;
      $('#tv-intro-topic').textContent=state.category||'';$('#tv-intro-level').textContent=state.difficulty||'';return;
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
    if(!config.SUPABASE_URL||!config.SUPABASE_ANON_KEY){els.state.textContent='Supabase er ikke sat op';els.state.classList.add('tv-error');return;}
    if(!window.supabase?.createClient){els.state.textContent='Supabase-klienten kunne ikke indlæses';els.state.classList.add('tv-error');return;}
    const client=window.supabase.createClient(config.SUPABASE_URL,config.SUPABASE_ANON_KEY);
    channel=client.channel('quiz-'+code,{config:{broadcast:{self:false},presence:{key:'display'}}});
    channel.on('broadcast',{event:'display-state'},({payload}={})=>renderState(payload));
    channel.on('broadcast',{event:'display'},({payload}={})=>{if(payload)sendToBoard(payload);});
    await new Promise((resolve,reject)=>channel.subscribe(async status=>{
      if(status==='SUBSCRIBED'){
        await channel.track({role:'display'});resolve();
        const sayHello=()=>channel.send({type:'broadcast',event:'display-hello',payload:{role:'display'}});
        sayHello();helloTimer=setInterval(()=>{if(!paired)sayHello();},2500);
      }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){els.state.textContent='Kunne ikke oprette TV-forbindelse';els.state.classList.add('tv-error');reject(new Error(status));}
    }));
  }
  window.addEventListener('pagehide',()=>{clearInterval(helloTimer);if(channel)window.supabase?.removeChannel(channel);});
  makeQr();connect().catch(()=>{});
})();
