'use strict';

(() => {
  const config=window.QUIZ_CONFIG||{},query=new URLSearchParams(location.search);
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ';
  const randomCode=()=>Array.from({length:4},()=>alphabet[crypto.getRandomValues(new Uint32Array(1))[0]%alphabet.length]).join('');
  const code=(query.get('code')||randomCode()).toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
  const $=selector=>document.querySelector(selector);
  const els={state:$('#tv-state'),pair:$('#tv-pair'),lobby:$('#tv-lobby'),stage:$('#tv-stage'),scoreboard:$('#tv-scoreboard'),intro:$('#tv-intro'),podium:$('#tv-podium'),mode:$('#tv-mode')};
  const rootUrl=new URL('index.html',location.href);
  const controllerUrl=new URL(rootUrl);controllerUrl.searchParams.set('styr',code);
  const playerUrl=new URL(rootUrl);playerUrl.searchParams.set('rum',code);
  $('#tv-code').textContent=code;$('#tv-control-link').href=controllerUrl.href;$('#tv-control-link').textContent=controllerUrl.href;
  $('#tv-room-code').textContent=code;
  if(!query.has('code')){const url=new URL(location.href);url.searchParams.set('code',code);history.replaceState(null,'',url.href);}

  let qrReady=false,boardReady=false,channel=null,helloTimer=null,paired=false,manualTvMode=false,tvMode=false;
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
  els.mode.onclick=()=>setTvMode(!tvMode);
  $('#tv-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('#tv-fullscreen').textContent='Fuld skærm understøttes ikke';}};
  els.scoreboard.src='scoreboard.html?embed=1&v=21';
  els.scoreboard.addEventListener('load',()=>{els.scoreboard.contentWindow.postMessage({type:'quizjagten-sync'},location.origin);if(manualTvMode)els.scoreboard.contentWindow.postMessage({type:'quizjagten-tv-mode',enabled:tvMode},location.origin);});
  window.addEventListener('message',event=>{
    if(event.source!==els.scoreboard.contentWindow||event.origin!==location.origin)return;
    if(event.data?.type==='quizjagten-ready'){boardReady=true;while(pending.length)els.scoreboard.contentWindow.postMessage(pending.shift(),location.origin);}
    if(event.data?.type==='quizjagten-tv-mode-auto'&&!manualTvMode)setTvMode(!!event.data.enabled,true);
  });
  function sendToBoard(message){if(!els.scoreboard.contentWindow)return;const localized={...message};if(message.language)document.documentElement.lang=message.language;if(boardReady)els.scoreboard.contentWindow.postMessage(localized,location.origin);else{pending.push(localized);if(pending.length>20)pending.splice(0,pending.length-20);}}
  function renderState(data){
    const state=data?.state||{},phase=state.phase||'lobby';
    if(data?.language){document.documentElement.lang=data.language;}
    paired=true;clearInterval(helloTimer);els.pair.hidden=true;els.state.classList.remove('tv-error');
    if(phase==='lobby'){
      els.state.textContent=data.language==='en'?'Lobby · join with the QR code':'Lobby · scan QR-koden';
      els.lobby.hidden=false;els.stage.hidden=true;$('#tv-player-count').textContent=data.language==='en'?`${data.connected||0} of ${data.total||0} connected`:`${data.connected||0} af ${data.total||0} tilsluttet`;
      if(!qrReady)makeQr();return;
    }
    els.lobby.hidden=true;els.stage.hidden=false;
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
