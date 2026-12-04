'use strict';
/* Quizjagten – PWA med solo, duel og selskabsspil.
   Spørgsmål læses fra questions.json. Live-spil bruger Supabase Realtime (kun broadcast/presence, ingen tabeller). */

const CFG = Object.assign({
  APP_NAVN: 'Quizjagten', VIS_KLADDER: false,
  SUPABASE_URL: '', SUPABASE_ANON_KEY: '', LIVE_SEKUNDER: 20
}, window.QUIZ_CONFIG || {});
const MAX_LIVE_PLAYERS = 50;

const KAT = {
  historie: 'Historie', geografi: 'Geografi', natur: 'Natur', sport: 'Sport',
  underholdning: 'Underholdning', videnskab: 'Videnskab', sprog_kultur: 'Sprog & kultur', mad_drikke: 'Mad & drikke', blandet: 'Blandet'
};
const KAT_EN = { historie: 'History', geografi: 'Geography', natur: 'Nature', sport: 'Sports', underholdning: 'Entertainment', videnskab: 'Science', sprog_kultur: 'Language & culture', mad_drikke: 'Food & drink', blandet: 'Mixed' };
const NIV = { 1: 'Let', 2: 'Middel', 3: 'Svær', 4: 'Ekspert' };
const NIV_EN = { 1: 'Easy', 2: 'Medium', 3: 'Hard', 4: 'Expert' };
const UI_EN = {
  'Hovedmenu':'Main menu','Til forsiden':'Go to home page','Sprog / Language':'Language','Vælg quizsprog':'Choose quiz language','Spiltyper':'Game modes','Sådan spiller du':'How to play','Kilder':'Sources','Hent app':'Get the app','Vi bruger ingen annoncecookies eller annoncetrackere. Spillernavne gemmes kun lokalt i op til 12 timer. Aggregeret statistik og tekniske fejl sendes til Supabase, som også behandler almindelige forbindelsesmetadata.':'We use no advertising cookies or ad trackers. Player names are stored locally for up to 12 hours. Aggregate usage statistics and technical errors are sent to Supabase, which also processes standard connection metadata.',
  'Almen viden':'General knowledge','solo og selskab':'solo and group play','Velkommen til':'Welcome to','Spil alene eller sammen med vennerne. Vælg blandt':'Play solo or with friends. Choose from','spørgsmål i':'questions across','emner.':'categories.','Spil dagens quiz':'Play today’s quiz','Vælg spiltyper':'Choose a game mode','Alene eller sammen':'Solo or together','Hvad vil du spille?':'What would you like to play?','En quiz til enhver anledning':'A quiz for every occasion','Vælg en spiltype, og kom i gang med det samme.':'Choose a game mode and get started right away.','Alene':'Solo','To spillere':'Two players','Selskab':'Group play',
  'Dagens quiz':'Daily quiz','Klaret i dag: ':'Completed today: ','af':'of','rigtige':'correct','Samme 10 spørgsmål for alle i dag':'The same 10 questions for everyone today','Træning':'Practice','Vælg selv emner og sværhedsgrad':'Choose topics and difficulty','Ét forkert svar, og det er slut. Rekord: ':'One wrong answer and it’s over. Best: ','Spørg løs':'Read aloud','Læs op og svar frit – med eller uden point og tur':'Read questions aloud and answer freely, with or without points and turns','Duel på én telefon':'Pass-and-play duel','Send telefonen frem og tilbage':'Pass the phone back and forth','Udfordr en ven':'Challenge a friend','Send et link – I får de samme spørgsmål':'Send a link — you’ll get the same questions','Live på storskærm':'Live on the big screen','Alle svarer på deres egen telefon':'Everyone answers on their own phone','Tidslinjen':'Timeline','Placér begivenheder sammen på en fælles tidslinje':'Place events together on a shared timeline','Kræver Supabase-nøgler i config.js':'Requires Supabase keys in config.js','Deltag i live-spil':'Join a live game','Har du fået en kode?':'Have you received a code?','Quizmaster':'Quizmaster','Én læser op – ingen andre skærme':'One person reads aloud — no extra screens',
  'Let at komme i gang':'Easy to get started','Vælg et spil.':'Choose a game.','Find jeres svar.':'Find your answers.','Spil en hurtig quiz alene, send en udfordring til en ven, eller lav en quiz for hele selskabet. I kan vælge emner og sværhedsgrad, når spiltypen giver mulighed for det.':'Play a quick quiz solo, challenge a friend, or host a quiz for a group. Choose topics and difficulty when the game mode allows it.','Vælg spiltype':'Choose a game mode','Dagens quiz, duel, survival og meget mere.':'Daily quiz, duel, survival, and more.','Svar på spørgsmål':'Answer questions','Få point for hvert rigtigt svar.':'Earn points for every correct answer.','Spil igen eller del':'Play again or share','Udfordr vennerne, eller fortsæt sammen.':'Challenge friends or keep playing together.','Nogle spørgsmål er oversat og bearbejdet fra':'Some questions are translated and adapted from','under':'under','Oversættelserne er redigeret.':'Translations have been edited.','Spørgsmål er hentet fra psch.dk - Trivia Quizdatabase':'Questions sourced from psch.dk - Trivia Quizdatabase',
  'Emner':'Topics','Vælg de emner, du vil have spørgsmål fra. Vælg alle for en blandet quiz.':'Choose the topics for your questions. Select all for a mixed quiz.','Sværhedsgrad':'Difficulty','Vælg niveau, eller bland alle niveauer.':'Choose a level or mix all levels.','Blandet':'Mixed','Let':'Easy','Middel':'Medium','Svær':'Hard','Ekspert':'Expert','Antal spørgsmål':'Number of questions','Hvor mange spørgsmål quizzen skal indeholde.':'How many questions to include in the quiz.','Start':'Start','Start duel':'Start duel','Start quizzen':'Start the quiz','Næste':'Next','Næste spørgsmål':'Next question','Se resultat':'See results','Se vinderen':'See the winner','Se vindere':'See winners','Færdig':'Finished','Rigtigt':'Correct','Forkert':'Incorrect','Vis svar':'Reveal answer','Afslut og se stilling':'Finish and view standings','Stilling':'Standings','Uafgjort':'It’s a tie',' vinder':' wins',' fører':' is leading','Spørgsmål':'Question','Spørgsmål til':'Question for','Point efter sværhedsgrad: Let 1, Middel 2, Svær 3, Ekspert 5.':'Points by difficulty: Easy 1, Medium 2, Hard 3, Expert 5.','Du svarede':'You answered','Du fik':'You scored','point':'points','Rigtige svar':'Correct answers','Forklaring':'Explanation','Svaret var:':'The answer was:','Ny rekord':'New record','Slut':'Game over','Overlevelse':'Survival','Svar rigtigt så længe du kan. For hver 3 rigtige bliver det sværere. Ét forkert svar, og spillet slutter.':'Answer correctly for as long as you can. The difficulty increases every 3 correct answers. One wrong answer ends the game.','i træk':'in a row','Som valgt':'As selected','Spiller':'Player','Giv telefonen til':'Pass the phone to','Næste spiller':'Next player','Du blev nummer':'You finished in place','Udfordr en ven':'Challenge a friend','Send udfordringen':'Send the challenge','Kopiér link':'Copy link','Kopieret':'Copied','Kopiér':'Copy','Del':'Share','Du er blevet udfordret af':'You have been challenged by','Start udfordring':'Start challenge','Quizmaster':'Quizmaster','Tilføj spillere':'Add players','Spillernavn':'Player name','Tilføj':'Add','Fjern':'Remove','Point':'Points','Ingen spørgsmål passer – vælg flere emner':'No questions match — choose more topics','Der er ingen spørgsmål endnu':'There are no questions yet','Der er ingen godkendte spørgsmål endnu. Sæt status til "godkendt" i questions.json, eller slå VIS_KLADDER til i config.js.':'There are no approved questions yet. Set the status to "godkendt" in questions.json or enable VIS_KLADDER in config.js.',
  'Meld fejl i spørgsmålet':'Report a question','Forkert svar':'Wrong answer','Uklart spørgsmål':'Unclear question','Forældet':'Out of date','Andet':'Other','Kommentar (valgfri)':'Comment (optional)','Send fejlmelding':'Send report','Tak – fejlmeldingen er sendt.':'Thanks — your report has been sent.','Fejlmeldingen blev ikke sendt – tjek forbindelsen og prøv igen':'Report not sent — check your connection and try again',
  'Live-spil er ikke sat op':'Live play is not set up','Live på storskærm':'Live on the big screen','Vis denne skærm på TV eller computer. Deltagerne svarer på deres egen telefon – hurtige svar giver flest point.':'Show this screen on a TV or computer. Players answer on their own phones — faster answers earn more points.','Gå automatisk videre':'Advance automatically','Vis først svar og stilling. Gå videre efter 7 sekunder, når alle har svaret eller tiden er gået.':'Reveal answers and standings first. Continue after 7 seconds, once everyone has answered or time has run out.','Visning':'View','Delt':'Split','Grafik':'Graphic','Gå ind på':'Go to','og tast koden':'and enter the code','Start quizzen':'Start the quiz','sekunder pr. spørgsmål':'seconds per question','deltager':'player','deltagere':'players','Venter på deltagere':'Waiting for players','Venter på quizdeltagere …':'Waiting for quiz players…','Vis svar nu':'Reveal answers now','Alle har svaret':'Everyone has answered','Tiden er gået':'Time is up','Svarene er vist':'Answers revealed','næste spørgsmål om':'next question in','sek.':'sec.','Rigtigt svar:':'Correct answer:','Hurtigst:':'Fastest:','Ingen nåede at svare':'No one managed to answer','Vis kun grafikken':'Show graphic only','Vis svarfordeling og forklaring':'Show answer distribution and explanation','Fuld skærm understøttes ikke i denne browser':'Fullscreen is not supported in this browser','Spillet er slut':'The game is over','Nyt spil':'New game','Deltag i live-spil':'Join a live game','Kode':'Code','Dit navn':'Your name','Deltag':'Join','Koden har 4 bogstaver':'The code must have 4 letters','Skriv dit navn':'Enter your name','Forbinder …':'Connecting…','Tiden er gået':'Time is up','Venter på værtens resultat. Dit svar blev ikke bekræftet.':'Waiting for the host’s result. Your answer was not confirmed.','Svaret er ikke bekræftet':'Answer not confirmed','Værten har ikke bekræftet dit svar endnu. Prøv at sende det igen.':'The host has not confirmed your answer yet. Try sending it again.','Prøv igen':'Try again','Sender svar…':'Sending answer…','Venter på bekræftelse fra værten.':'Waiting for confirmation from the host.','Svar modtaget':'Answer received','Værten har registreret dit svar. Venter på de andre…':'The host has recorded your answer. Waiting for the others…','Du er med':'You’re in','Venter på at værten starter quizzen.':'Waiting for the host to start the quiz.','Ingen vært endnu':'No host yet','Tjek at koden':'Check that the code','er rigtig. Du kommer automatisk med, når værten åbner rummet.':'is correct. You’ll join automatically when the host opens the room.','Intet svar':'No answer','Svaret var:':'The answer was:','Du ligger nummer':'You are in place','Du vandt!':'You won!','Spørgsmålene kunne ikke hentes':'Could not load questions','Tjek forbindelsen og genindlæs siden.':'Check your connection and reload the page.','Opretter rum …':'Creating room…','Kunne ikke forbinde':'Could not connect','Kunne ikke forbinde til Supabase':'Could not connect to Supabase','Kunne ikke hente ':'Could not load ',
  'Sekunder pr. spørgsmål':'Seconds per question','Hvor lang tid deltagerne har til hvert svar.':'How long players have to answer each question.','Gå automatisk videre':'Advance automatically','Vis først svar og stilling. Gå videre efter 7 sekunder, når alle har svaret eller tiden er gået.':'Reveal answers and standings first. Continue after 7 seconds, once everyone has answered or time has run out.','Opret rum':'Create room','Værtskontroller':'Host controls','Bobler':'Bubbles','Rumkapløb':'Space race','Tovtrækning':'Tug-of-war','Energikerner':'Energy cores','Bjergetape':'Mountain stage','G: visning · V: grafik · 1–5: vælg · M: lyd · mellemrum: fortsæt':'G: view · V: graphic · 1–5: choose · M: sound · space: continue','Lyd: ':'Sound: ','Næste spørgsmål om ':'Next question in ',' sek.':' sec.','Rigtigt svar:':'Correct answer:','Du vandt!':'You won!','Du blev nummer ':'You finished in place ','Du ligger nummer ':'You are in place ','i træk':'in a row','POINT':'POINTS',
  'Tilbage':'Back','Til forsiden':'Home','Fuld skærm':'Fullscreen','Luk fuld skærm':'Exit fullscreen','Auto: fra':'Auto: off','Auto: til':'Auto: on','Lyd: til':'Sound: on','Lyd: fra':'Sound: off','Nulstil':'Reset','Live-scoreboard':'Live scoreboard','værtsstyret':'host controls','Næste spørgsmål ▸':'Next question ▸','Antal hold':'Number of teams','Mellemrum':'Space','næste runde':'next round','skift visning':'change view','Opladning, pointanimationer, førerbanner, konfetti, stimebonus og lyd.':'Charging, score animations, leader banner, confetti, streak bonus, and sound.','Luk fuld skærm ✕':'Exit fullscreen ✕','STILLING':'STANDINGS','Klar':'Ready','Svarene tælles op':'Counting answers','Tryk mellemrum eller "Næste spørgsmål"':'Press space or “Next question”','Første fører: ':'First in the lead: ','Ny fører: ':'New leader: ',' vinder!':' wins!','Bjergtrøjen:':'King of the mountain:','point':'points','Næste spørgsmål om ':'Next question in ',' · næste spørgsmål':' · next question','Hurtigst':'Fastest','Afventer':'Waiting','Indlæser':'Loading'
};
const UI_EN_ENTRIES = Object.entries(UI_EN).sort((a, b) => b[0].length - a[0].length);
function localizeText(text) {
  if (quizLanguage !== 'en' || !text) return text;
  if (/^Spørgsmål \d+ af \d+$/.test(text.trim())) return text.replace(/Spørgsmål (\d+) af (\d+)/, 'Question $1 of $2');
  if (/^\d+ af \d+$/.test(text.trim())) return text.trim().replace(/(\d+) af (\d+)/, '$1 of $2');
  return UI_EN_ENTRIES.reduce((value, [da, en]) => {
    if (/^[\p{L}\p{N}_]+$/u.test(da)) {
      const escaped = da.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return value.replace(new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}(?=$|[^\\p{L}\\p{N}_])`, 'giu'), (_match, prefix) => prefix + en);
    }
    return value.replaceAll(da, en);
  }, text);
}
function localizeTree(root) {
  if (quizLanguage !== 'en' || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const translated = localizeText(walker.currentNode.nodeValue);
    if (translated !== walker.currentNode.nodeValue) walker.currentNode.nodeValue = translated;
  }
  const elements = [root, ...root.querySelectorAll('*')];
  for (const el of elements) for (const attr of ['aria-label', 'title', 'placeholder']) {
    if (el.hasAttribute(attr)) {
      const original = el.getAttribute(attr), translated = localizeText(original);
      if (translated !== original) el.setAttribute(attr, translated);
    }
  }
}
const uiObserver = new MutationObserver(records => {
  if (quizLanguage !== 'en') return;
  for (const record of records) {
    if (record.type === 'characterData') {
      const translated = localizeText(record.target.nodeValue);
      if (translated !== record.target.nodeValue) record.target.nodeValue = translated;
    }
    else for (const node of record.addedNodes) if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) localizeTree(node);
  }
});
uiObserver.observe(document.body, { subtree: true, childList: true, characterData: true });
const POINT = { 1: 1, 2: 2, 3: 3, 4: 5 };
const SHAPES = ['▲', '◆', '●', '■'];
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const QR_JS = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';

let ALL = [];      // hele banken (til udfordrings-links)
let BANK = [];     // kun spilbare spørgsmål (alle typer)
let BANK_MC = [];  // spilbare med svarmuligheder (mc + sandt/falsk)
let BANK_DA = [];
let BANK_EN = null;
let TIMELINE = [];
let quizLanguage = 'da';
const isPlayableStatus = status => status == null || status === 'godkendt' || status === 'live' || (CFG.VIS_KLADDER && ['kladde', 'draft', 'review'].includes(status));
let cleanup = null;
let installPrompt = null;
let wakeLock = null;
let liveScoreboardFrame = null;
let liveScoreboardHost = null;
let liveScoreboardFullscreen = false;
let scoreboardReady = false;
let liveDisplayBroadcast = null;
let pendingScoreboardMessages = [];
let lastScoreboardMessage = null;
let scoreboardSnapshot = [];

/* ---------- Hjælpere ---------- */
const app = document.getElementById('app');
const reducedMotion = () => window.QJ.reducedMotion();
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) {
    try {
      const raw = localStorage.getItem(k); if (!raw) return d;
      const value = JSON.parse(raw);
      if (/^(navn|spoerg-sidst|duel-sidst|qm-hold)$/.test(k)) {
        if (!value?._qjPrivate || !Number.isFinite(value.savedAt) || Date.now() - value.savedAt > 12 * 60 * 60 * 1000) { localStorage.removeItem(k); return d; }
        return value.value;
      }
      return value;
    } catch { return d; }
  },
  set(k, v) {
    try {
      const value = /^(navn|spoerg-sidst|duel-sidst|qm-hold)$/.test(k) ? { _qjPrivate: true, savedAt: Date.now(), value: v } : v;
      localStorage.setItem(k, JSON.stringify(value));
    } catch { }
  }
};
function cleanPrivateStorage() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (!/^(navn|spoerg-sidst|duel-sidst|qm-hold)$/.test(key || '') && !key?.startsWith('qj-player-')) continue;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if ((!key.startsWith('qj-player-') && !saved?._qjPrivate) || !Number.isFinite(saved?.savedAt) || Date.now() - saved.savedAt > 12 * 60 * 60 * 1000) localStorage.removeItem(key);
    } catch { localStorage.removeItem(key); }
  }
}

function ensureScoreboardHost() {
  if (!liveScoreboardHost) {
    liveScoreboardHost = document.createElement('div');
    liveScoreboardHost.id = 'live-scoreboard-host';
    liveScoreboardHost.hidden = true;
    document.body.append(liveScoreboardHost);
  }
  return liveScoreboardHost;
}
function ensureScoreboardFrame() {
  if (!liveScoreboardFrame) {
    liveScoreboardFrame = document.createElement('iframe');
    liveScoreboardFrame.id = 'scoreboard-frame';
    liveScoreboardFrame.title = 'Animeret live-scoreboard';
    liveScoreboardFrame.allow = 'fullscreen';
    liveScoreboardFrame.allowFullscreen = true;
    liveScoreboardFrame.addEventListener('load', () => {
      scoreboardReady = false;
      liveScoreboardFrame.contentWindow.postMessage({ type: 'quizjagten-sync' }, location.origin);
    });
    liveScoreboardFrame.src = 'scoreboard.html?embed=1&v=23';
    ensureScoreboardHost().append(liveScoreboardFrame);
  }
  return liveScoreboardFrame;
}
function sendScoreboardMessage(message) {
  ensureScoreboardFrame();
  const localizedMessage = { ...message, language: quizLanguage };
  lastScoreboardMessage = localizedMessage;
  liveDisplayBroadcast?.(localizedMessage);
  if (message.type === 'quizjagten-question' || message.type === 'quizjagten-round' || message.type === 'quizjagten-standings') scoreboardSnapshot = [localizedMessage];
  else if (message.type === 'quizjagten-answer-status' && scoreboardSnapshot[0]?.type === 'quizjagten-question') scoreboardSnapshot = [scoreboardSnapshot[0], localizedMessage];
  if (scoreboardReady) liveScoreboardFrame.contentWindow.postMessage(localizedMessage, location.origin);
  else pendingScoreboardMessages.push(localizedMessage);
}
function syncScoreboardFullscreen() {
  if (!liveScoreboardFrame) return;
  if (document.fullscreenElement === liveScoreboardFrame) {
    liveScoreboardFullscreen = true;
    liveScoreboardHost.hidden = false;
    sendScoreboardMessage({ type: 'quizjagten-graphic-mode', enabled: true });
    return;
  }
  if (!liveScoreboardFullscreen) return;
  liveScoreboardFullscreen = false;
  sendScoreboardMessage({ type: 'quizjagten-graphic-mode', enabled: false });
  const slot = $('#scoreboard-frame-slot');
  if (slot) slot.append(liveScoreboardFrame);
  liveScoreboardHost.hidden = true;
}
document.addEventListener('fullscreenchange', syncScoreboardFullscreen);
window.addEventListener('message', event => {
  if (event.source !== liveScoreboardFrame?.contentWindow || event.origin !== location.origin) return;
  if (event.data?.type === 'quizjagten-ready') {
    scoreboardReady = true;
    for (const message of pendingScoreboardMessages) liveScoreboardFrame.contentWindow.postMessage(message, location.origin);
    pendingScoreboardMessages = [];
    const snapshot = scoreboardSnapshot.length ? scoreboardSnapshot : lastScoreboardMessage ? [lastScoreboardMessage] : [];
    for (const message of snapshot) liveScoreboardFrame.contentWindow.postMessage(message, location.origin);
  }
  if (event.data?.type === 'quizjagten-exit-fullscreen') document.exitFullscreen?.();
});
function destroyScoreboard() {
  if (document.fullscreenElement === liveScoreboardFrame) document.exitFullscreen?.();
  liveScoreboardFrame?.remove();
  liveScoreboardFrame = null;
  scoreboardReady = false;
  pendingScoreboardMessages = [];
  lastScoreboardMessage = null;
  scoreboardSnapshot = [];
  liveScoreboardFullscreen = false;
  if (liveScoreboardHost) liveScoreboardHost.hidden = true;
}

function render(html) {
  if (liveScoreboardFrame && app.contains(liveScoreboardFrame)) ensureScoreboardHost().append(liveScoreboardFrame);
  app.innerHTML = html;
  $$('#app h1, #app h2, #app h3, #app .turnname').forEach(heading => {
    if (/\d/.test(heading.textContent)) heading.classList.add('has-number');
  });
  window.QJAnalytics?.onRender(app);
  document.documentElement.lang = quizLanguage;
  localizeTree(app);
  const slot = $('#scoreboard-frame-slot');
  if (slot && liveScoreboardFrame && !liveScoreboardFullscreen) slot.append(liveScoreboardFrame);
  if (!liveScoreboardFullscreen && liveScoreboardHost) liveScoreboardHost.hidden = true;
  window.scrollTo(0, 0);
  $$('[data-home]').forEach(b => b.addEventListener('click', goHome));
}
function goHome() {
  window.QJAnalytics?.abandon();
  if (cleanup) { try { cleanup(); } catch { } cleanup = null; }
  if (new URLSearchParams(location.search).has('vaert')) clearHostResumeUrl();
  const url = new URL(location.href);
  if (url.searchParams.has('vis')) {
    url.searchParams.delete('vis');
    history.replaceState(null, '', url);
  }
  destroyScoreboard();
  releaseWake();
  home();
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some(s => s.src === src)) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Kunne ikke hente ' + src));
    document.head.appendChild(s);
  });
}
async function keepAwake() { try { if (wakeLock && !wakeLock.released) return; wakeLock = await navigator.wakeLock?.request('screen'); wakeLock?.addEventListener('release', () => { wakeLock = null; }, { once: true }); } catch { } }
function releaseWake() { try { wakeLock?.release(); } catch { } wakeLock = null; }
const today = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toLocaleDateString('sv-SE'); };

/* Seedet tilfældighed, så alle får de samme spørgsmål (dagens quiz) */
function seedFrom(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
function rngFrom(seed) {
  let a = seedFrom(String(seed));
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- Udvælgelse af spørgsmål ---------- */
const QUESTION_HISTORY_KEY = 'quizjagten-question-history-v1';
function questionHistory() {
  const history = store.get(QUESTION_HISTORY_KEY, []);
  const migratedKey = QUESTION_HISTORY_KEY + '-daily-migrated';
  if (!store.get(migratedKey, false)) {
    const ids = new Set(history);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!/^dag-\d{4}-\d{2}-\d{2}$/.test(key || '')) continue;
      try { for (const id of JSON.parse(localStorage.getItem(key))?.ids || []) ids.add(id); } catch { }
    }
    const migrated = [...ids].slice(-5000);
    store.set(QUESTION_HISTORY_KEY, migrated);
    store.set(migratedKey, true);
    return migrated;
  }
  return history;
}
function questionTextKey(question) {
  const text = String(typeof question === 'string' ? question : question?.spoergsmaal || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('da');
  return 'text:' + text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
function rememberQuestions(questions) {
  const history = questionHistory();
  const recent = new Set(history);
  for (const question of questions) {
    const id = typeof question === 'string' ? question : question?.id;
    if (!id) continue;
    recent.delete(id);
    recent.add(id);
    const textKey = typeof question === 'string' ? '' : questionTextKey(question);
    if (textKey && textKey !== 'text:') { recent.delete(textKey); recent.add(textKey); }
  }
  store.set(QUESTION_HISTORY_KEY, [...recent].slice(-5000));
}
function pick({ kat = null, niv = null, n = 10, rnd = Math.random, exclude = new Set(), alle = false, avoidHistory = true } = {}) {
  const pool = (alle ? BANK : BANK_MC).filter(q => !exclude.has(q.id) && !exclude.has(questionTextKey(q)) && (!kat || kat.includes(q.kategori)) && (!niv || q.niveau === niv));
  if (!avoidHistory) return uniqueQuestions(shuffle(pool, rnd), n);
  const history = questionHistory();
  const lastSeen = new Map(history.map((id, index) => [id, index]));
  const ordered = shuffle(pool, rnd).sort((a, b) => (lastSeen.get(a.id) ?? lastSeen.get(questionTextKey(a)) ?? -1) - (lastSeen.get(b.id) ?? lastSeen.get(questionTextKey(b)) ?? -1));
  return uniqueQuestions(ordered, n);
}
function uniqueQuestions(questions, n) {
  const seen = new Set();
  return questions.filter(q => { const key = questionTextKey(q); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, n);
}
function levelsFor(n) {
  const pattern = [1, 2, 1, 2, 3, 2, 3, 1, 4, 3];
  return Array.from({ length: n }, (_, i) => pattern[i % pattern.length]).sort((a, b) => a - b);
}
function pickMixed({ kat = null, levels = levelsFor(10), rnd = Math.random, exclude = new Set(), alle = false, avoidHistory = true } = {}) {
  const used = new Set(exclude), out = [];
  for (const lv of levels) {
    const q = pick({ kat, niv: lv, n: 1, rnd, exclude: used, alle, avoidHistory })[0] || pick({ kat, n: 1, rnd, exclude: used, alle, avoidHistory })[0];
    if (q) { used.add(q.id); used.add(questionTextKey(q)); out.push(q); }
  }
  return out;
}
function pickSet({ kat, niv, n, rnd, exclude = new Set(), alle = false, avoidHistory = true }) { return niv ? pick({ kat, niv, n, rnd, exclude, alle, avoidHistory }) : pickMixed({ kat, levels: levelsFor(n), rnd, exclude, alle, avoidHistory }); }
function optionsFor(q, rnd = Math.random) {
  const result = window.QJAnswerOptions.forQuestion(q, quizLanguage, rnd);
  return { opts: result.options, correct: result.correct, order: result.order };
}
const categoryName = key => key === 'brugerquiz' ? (quizLanguage === 'en' ? 'User-created' : 'Lavet af en bruger') : (quizLanguage === 'en' ? KAT_EN : KAT)[key] || key;
const difficultyName = level => (quizLanguage === 'en' ? NIV_EN : NIV)[level];
const numberLocale = () => quizLanguage === 'en' ? 'en-GB' : 'da-DK';
// Years are identifiers, so locale thousands separators must never be applied.
const formatYear = value => String(Math.trunc(Number(value) || 0));
function plural(count, singular, pluralForm) {
  return Number(count) === 1 ? singular : pluralForm;
}
function animateTimelineCounters(root) {
  const counters = root.querySelectorAll('[data-count-to]');
  for (const element of counters) {
    const target = Number(element.dataset.countTo) || 0;
    const show = value => { element.textContent = `${element.dataset.prefix || ''}${Math.round(value).toLocaleString(numberLocale())}${element.dataset.suffix || ''}`; };
    if (reducedMotion() || !Number.isFinite(target)) { show(target); continue; }
    const started = performance.now(), duration = 800;
    element.animate?.([{ transform: 'translateY(5px)', opacity: .65 }, { transform: 'translateY(0)', opacity: 1 }], { duration, easing: getComputedStyle(root).getPropertyValue('--qj-ease-out-cubic').trim() || 'cubic-bezier(.33,1,.68,1)' });
    const frame = now => { const progress = Math.min(1, (now - started) / duration), eased = 1 - Math.pow(1 - progress, 3); show(target * eased); if (progress < 1) requestAnimationFrame(frame); };
    show(0); requestAnimationFrame(frame);
  }
}
function timelineRecentIds() {
  const saved = store.get('qj-tl-recent', store.get('quizjagten-timeline-recent', []));
  return Array.isArray(saved) ? saved.flatMap(item => typeof item === 'string' ? [item] : Array.isArray(item) ? item.map(card => typeof card === 'string' ? card : card?.id).filter(Boolean) : Array.isArray(item?.ids) ? item.ids : []) : [];
}
function rememberTimelineDeck(anchors, deck) {
  const ids = [...(anchors || []), ...(deck || [])].map(card => card?.id).filter(Boolean);
  store.set('qj-tl-recent', [...new Set([...timelineRecentIds(), ...ids])].slice(-30));
}
function drawTimelineGame(rounds = 10) {
  const recentGames = timelineRecentIds();
  const anchors = window.QJTimelineCore.pickAnchors(TIMELINE, { recentGames });
  const anchorIds = new Set(anchors.map(card => card.id));
  const pool = TIMELINE.filter(card => card.status === 'live' && !anchorIds.has(card.id));
  const deck = window.QJTimelineCore.pickCards(pool, Number(rounds) || 10, { recentGames });
  return { anchors, deck };
}

/* ---------- Statistik og fejlmeldinger (Supabase, valgfrit) ---------- */
const SB_OK = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const LIVE_OK = SB_OK || !!window.QJLocalTransport?.enabled;
function rpc(fn, body) {
  if (window.QJLocalTransport?.enabled) return Promise.resolve();
  const key = CFG.SUPABASE_ANON_KEY;
  const headers = { 'Content-Type': 'application/json', apikey: key };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key; // gammel anon-nøgle (JWT)
  return fetch(`${CFG.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
    method: 'POST', keepalive: true, headers, body: JSON.stringify(body)
  }).then(r => { if (!r.ok) throw new Error('Supabase svarede ' + r.status); });
}

/* Svar lægges i kø (localStorage) og sendes samlet – virker også efter offline-spil */
const TOPIC_PROGRESS_KEY = 'quizjagten-topic-progress-v1';
function logAnswer(qid, ok) {
  if (!qid) return;
  const question = ALL.find(item => item.id === qid);
  if (question?.kategori) {
    const progress = store.get(TOPIC_PROGRESS_KEY, []);
    progress.push({ topic: question.kategori, ok: !!ok, at: Date.now() });
    store.set(TOPIC_PROGRESS_KEY, progress.slice(-1800));
  }
  if (!SB_OK || CFG.LOG_SVAR === false) return;
  const queue = store.get('svar-ko', []);
  queue.push({ q: qid, ok: !!ok });
  store.set('svar-ko', queue.slice(-500));
  clearTimeout(logAnswer._t);
  logAnswer._t = setTimeout(flushAnswers, queue.length >= 10 ? 0 : 4000);
}
let flushing = false;
async function flushAnswers() {
  if (!SB_OK || flushing || !navigator.onLine) return;
  const batch = store.get('svar-ko', []).slice(0, 50);
  if (!batch.length) return;
  flushing = true;
  try {
    await rpc('log_answers', { answers: batch });
    store.set('svar-ko', store.get('svar-ko', []).slice(batch.length));
    flushing = false;
    if (store.get('svar-ko', []).length) flushAnswers();
  } catch { flushing = false; } // prøves igen næste gang
}
window.addEventListener('online', flushAnswers);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAnswers(); });

const reportHtml = () => SB_OK ? '<div class="report" id="rep"><button class="linkbtn" id="repbtn">Meld fejl i spørgsmålet</button></div>' : '';
function bindReport(q) {
  const btn = $('#repbtn');
  if (!btn) return;
  btn.onclick = () => {
    $('#rep').innerHTML = `<div class="chips" id="reasons">${[['forkert_svar', 'Forkert svar'], ['uklart', 'Uklart spørgsmål'], ['foraeldet', 'Forældet'], ['andet', 'Andet']]
      .map(([v, l]) => `<button class="chip" data-v="${v}" aria-pressed="false">${l}</button>`).join('')}</div>
      <input type="text" id="repc" maxlength="500" placeholder="Kommentar (valgfri)" style="margin-top:10px">
      <button class="btn" id="repsend" disabled>Send fejlmelding</button>`;
    let reason = null;
    $$('#reasons .chip').forEach(c => c.onclick = () => {
      $$('#reasons .chip').forEach(x => x.setAttribute('aria-pressed', 'false'));
      c.setAttribute('aria-pressed', 'true'); reason = c.dataset.v; $('#repsend').disabled = false;
    });
    $('#repsend').onclick = async () => {
      $('#repsend').disabled = true;
      try {
        await rpc('report_question', { p_qid: q.id, p_reason: reason, p_comment: $('#repc').value });
        $('#rep').innerHTML = '<p class="hint">Tak – fejlmeldingen er sendt.</p>';
      } catch {
        toast('Fejlmeldingen blev ikke sendt – tjek forbindelsen og prøv igen');
        $('#repsend').disabled = false;
      }
    };
  };
}

/* ---------- UI-byggeklodser ---------- */
const dots = n => `<span class="niv" aria-label="${quizLanguage === 'en' ? 'Difficulty' : 'Sværhedsgrad'}: ${(quizLanguage === 'en' ? NIV_EN : NIV)[n]}">${[1, 2, 3, 4].map(i => `<b class="${i <= n ? 'on' : ''}"></b>`).join('')}<em>${(quizLanguage === 'en' ? NIV_EN : NIV)[n]}</em></span>`;
const topbar = (info = '', score = '', progress = null) => `
  <div class="top"><button class="x" data-home aria-label="Til forsiden">✕</button>
    <div class="info">${info}${progress !== null ? `<div class="progress"><i style="width:${progress}%"></i></div>` : ''}</div>
    <div class="score">${score}</div></div>`;
const tilesHtml = (opts, cls = '') => `<div class="tiles ${cls}">${opts.map((o, i) =>
  `<button class="tile a${i}" data-i="${i}"><span class="shape" aria-hidden="true">${SHAPES[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>`;

function markTiles(chosen, correct) {
  $$('.tile').forEach((b, j) => {
    b.disabled = true;
    if (j === correct) b.classList.add('right');
    else if (j === chosen) b.classList.add('wrong');
    else b.classList.add('dim');
  });
}

/* Stiller ét spørgsmål og venter på svar + "Næste" */
function ask(q, { head = '', rnd = Math.random, next = 'Næste' } = {}) {
  return new Promise(resolve => {
    const { opts, correct } = optionsFor(q, rnd);
    const t0 = performance.now();
    render(`<div class="screen">${head}
      <div class="qmeta"><span>${esc(categoryName(q.kategori))}</span>${dots(q.niveau)}</div>
      <h2 class="question">${esc(q.spoergsmaal)}</h2>
      ${tilesHtml(opts)}
      <div id="after" aria-live="polite"></div></div>`);
    $$('.tile').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i, ok = i === correct, ms = performance.now() - t0;
      markTiles(i, correct);
      logAnswer(q.id, ok);
      navigator.vibrate?.(ok ? 40 : [60, 40, 60]);
      const label = typeof next === 'function' ? next(ok) : next;
      const nextLabel = quizLanguage === 'en' ? ({ 'Næste': 'Next', 'Se resultat': 'See results' }[label] || label) : label;
      $('#after').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? (quizLanguage === 'en' ? 'Correct' : 'Rigtigt') : (quizLanguage === 'en' ? 'Incorrect' : 'Forkert')}</div>
        <p class="explain">${esc(q.forklaring)}</p><button class="btn primary" id="next">${nextLabel}</button>${reportHtml()}`;
      bindReport(q);
      $('#next').focus();
      $('#next').onclick = () => resolve({ q, ok, ms });
    }, { once: true }));
  });
}

/* Opsætning: kategorier, niveau, antal */
function setupFields({ count = true, defaultN = 10, mixedLabel = 'Blandet' } = {}) {
  return `
  <div class="field"><span class="lbl">Emner</span><small class="hint">Vælg de emner, du vil have spørgsmål fra. Vælg alle for en blandet quiz.</small><div class="chips" id="kats">
    ${Object.entries(KAT).map(([k, v]) => `<button class="chip" data-k="${k}" aria-pressed="true">${v}</button>`).join('')}
  </div></div>
  <div class="field"><span class="lbl">Sværhedsgrad</span><small class="hint">Vælg niveau, eller bland alle niveauer.</small>${seg('niv', [['mix', mixedLabel], ['1', 'Let'], ['2', 'Middel'], ['3', 'Svær'], ['4', 'Ekspert']], 'mix')}</div>
  ${count ? `<div class="field"><span class="lbl">Antal spørgsmål</span><small class="hint">Hvor mange spørgsmål quizzen skal indeholde.</small>${seg('n', [['5', '5'], ['10', '10'], ['15', '15'], ['20', '20']], String(defaultN))}</div>` : ''}`;
}
function seg(id, items, val) {
  return `<div class="seg" id="${id}" role="group">${items.map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === val}">${l}</button>`).join('')}</div>`;
}
function bindSetup() {
  $$('#kats .chip').forEach(c => c.onclick = () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'));
  $$('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = () => {
    s.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true');
  }));
}
const segVal = id => $(`#${id} [aria-pressed=true]`)?.dataset.v;
function readSetup() {
  const kats = $$('#kats .chip[aria-pressed=true]').map(c => c.dataset.k);
  const niv = segVal('niv');
  return {
    kat: kats.length && kats.length < Object.keys(KAT).length ? kats : null,
    niv: niv && niv !== 'mix' ? +niv : null,
    n: +(segVal('n') || 10)
  };
}

function recap(results) {
  return `<ul class="recap">${results.map(r => `<li><span class="mk ${r.ok ? 'ok' : 'no'}">${r.ok ? '✓' : '✗'}</span>
    <div>${esc(r.q.spoergsmaal)}<small>${esc(r.q.korrekt)}</small></div></li>`).join('')}</ul>`;
}

const INSTALL_SNOOZE_KEY = 'quizjagten-install-dismissed-until';
function isStandalone() {
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true || store.get('quizjagten-installed', false));
}
function installHelpText() {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return 'På iPhone eller iPad: Åbn siden i Safari, tryk på Del, vælg “Føj til hjemmeskærm”, og tryk derefter på “Tilføj”.';
  if (/Android/i.test(ua)) return 'På Android: Åbn browserens menu (⋮), og vælg “Installer app” eller “Føj til startskærm”.';
  return 'Åbn browserens menu eller installationsikonet ved adresselinjen, og vælg “Installer Quizjagten”.';
}
function installPopupStyles() {
  if ($('#quiz-install-styles')) return;
  const style = document.createElement('style');
  style.id = 'quiz-install-styles';
  style.textContent = `
    .quiz-install-backdrop{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:18px;background:rgba(5,7,20,.78);backdrop-filter:blur(8px);animation:quiz-install-in .18s ease-out}
    .quiz-install-card{position:relative;width:min(100%,460px);padding:26px;border:1px solid var(--border);border-radius:24px;background:var(--tavle);color:var(--papir);box-shadow:0 24px 80px rgba(0,0,0,.5)}
    .quiz-install-close{position:absolute;top:12px;right:12px;width:38px;height:38px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font-size:1.4rem;cursor:pointer}
    .quiz-install-mark{display:grid;place-items:center;width:56px;height:56px;margin:0 0 14px;border-radius:17px;background:var(--guld);color:var(--nat);font-size:1.8rem}
    .quiz-install-card h2{margin:0 38px 8px 0;font-size:1.55rem;line-height:1.15}
    .quiz-install-card p{margin:0 0 18px;color:var(--daemp);line-height:1.5}
    .quiz-install-actions{display:grid;gap:9px}
    .quiz-install-actions .btn{margin:0}
    .quiz-install-later{border:0;background:transparent;color:var(--daemp);padding:9px;cursor:pointer;font:inherit}
    @keyframes quiz-install-in{from{opacity:0}to{opacity:1}}
    @media(prefers-reduced-motion:reduce){.quiz-install-backdrop{animation:none}}
  `;
  document.head.appendChild(style);
}
function closeInstallPopup(snooze = true) {
  $('#quiz-install-backdrop')?.remove();
  if (snooze) store.set(INSTALL_SNOOZE_KEY, Date.now() + 7 * 864e5);
}
function showInstallPopup() {
  if (isStandalone() || $('#quiz-install-backdrop')) return;
  installPopupStyles();
  const backdrop = document.createElement('div');
  backdrop.id = 'quiz-install-backdrop';
  backdrop.className = 'quiz-install-backdrop';
  const dialog = document.createElement('section');
  dialog.className = 'quiz-install-card';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'quiz-install-title');
  const close = document.createElement('button');
  close.className = 'quiz-install-close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Luk installationsvejledningen');
  close.textContent = '×';
  close.onclick = () => closeInstallPopup();
  const mark = document.createElement('div');
  mark.className = 'quiz-install-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '↓';
  const title = document.createElement('h2');
  title.id = 'quiz-install-title';
  title.textContent = 'Hent Quizjagten';
  const description = document.createElement('p');
  description.textContent = installPrompt
    ? 'Installér quizzen på din enhed, så den ligger klar på hjemmeskærmen og kan åbnes som en app.'
    : installHelpText();
  const actions = document.createElement('div');
  actions.className = 'quiz-install-actions';
  if (installPrompt) {
    const installButton = document.createElement('button');
    installButton.className = 'btn primary';
    installButton.type = 'button';
    installButton.textContent = 'Installér Quizjagten';
    installButton.onclick = async () => {
      const promptEvent = installPrompt;
      if (!promptEvent) return closeInstallPopup();
      installButton.disabled = true;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') store.set('quizjagten-installed', true);
      } catch { /* browseren kan afvise prompten */ }
      installPrompt = null;
      closeInstallPopup();
    };
    actions.append(installButton);
  } else {
    const doneButton = document.createElement('button');
    doneButton.className = 'btn primary';
    doneButton.type = 'button';
    doneButton.textContent = 'Forstået';
    doneButton.onclick = () => closeInstallPopup();
    actions.append(doneButton);
  }
  const later = document.createElement('button');
  later.className = 'quiz-install-later';
  later.type = 'button';
  later.textContent = 'Ikke nu';
  later.onclick = () => closeInstallPopup();
  actions.append(later);
  dialog.append(close, mark, title, description, actions);
  backdrop.append(dialog);
  backdrop.addEventListener('click', event => { if (event.target === backdrop) closeInstallPopup(); });
  backdrop.addEventListener('keydown', event => { if (event.key === 'Escape') closeInstallPopup(); });
  document.body.append(backdrop);
  (installPrompt ? actions.querySelector('.btn') : close).focus();
}
function scheduleInstallPopup(afterGame = false) {
  const params = new URLSearchParams(location.search);
  if (!afterGame || isStandalone() || params.has('rum') || params.has('vaert') || Date.now() < Number(store.get(INSTALL_SNOOZE_KEY, 0))) return;
  clearTimeout(scheduleInstallPopup.timer);
  scheduleInstallPopup.timer = setTimeout(showInstallPopup, 1800);
}

/* ---------- Forside ---------- */
const ROOM_CODE_LABEL = ['Rumkode fra storskærmen (4 tegn)', 'Room code from the big screen (4 characters)'];
const USER_QUIZ_CODE_LABEL = ['Kode til en quiz, som nogen har lavet (8 tegn)', 'Code for a user-created quiz (8 characters)'];

function openDailyPreview() {
  const en = quizLanguage === 'en';
  const complete = store.get('dag-' + today());
  render(`<div class="screen">${topbar()}<h1 class="title">${en ? 'Daily quiz' : 'Dagens quiz'}</h1>
    <p class="lead">${en ? 'Ten new questions every day.' : 'Ti nye spørgsmål hver dag.'}</p>
    <button class="btn primary" id="daily-preview-start">${complete ? (en ? 'View today’s result' : 'Se dagens resultat') : (en ? 'Start daily quiz' : 'Start Dagens quiz')}</button></div>`);
  $('#daily-preview-start').onclick = dagens;
}

function home() {
  const en=quizLanguage==='en',live=LIVE_OK,daily=store.get('dag-'+today()),best=Number(store.get('surv-best',0))||0;
  const joinParams=new URLSearchParams(location.search),hashCode=location.hash.slice(1).match(/^[A-Za-z0-9]{4}$/)?.[0]||'',prefill=(joinParams.get('kode')||hashCode||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);
  const tx=(da,english)=>en?english:da;
  const mode=(m,icon,heading,description,disabled=false)=>`<button class="home-mode" data-m="${m}" ${disabled?'disabled':''}><span class="home-mode-icon" aria-hidden="true">${icon}</span><span class="home-mode-copy"><b>${heading}</b><small>${description}</small></span><span class="home-mode-arrow" aria-hidden="true">›</span></button>`;
  const dailyStatus=daily?(en?`Played · ${daily.ok}/${daily.n}`:`Spillet · ${daily.ok}/${daily.n}`):(en?'Not played today':'Ikke spillet i dag');
  render(`<div class="home-shell home-v2"><nav class="home-nav" aria-label="${tx('Hovedmenu','Main menu')}"><a class="home-logo" href="#" aria-label="Quizjagten">Quizjagten</a><div class="home-nav-links"><div class="home-language" role="group" aria-label="Language"><button type="button" data-lang="da" aria-pressed="${!en}">DA</button><button type="button" data-lang="en" aria-pressed="${en}">EN</button></div><a href="#spiltyper">${tx('Spiltyper','Game modes')}</a><a href="#saadan">${tx('Sådan spiller du','How to play')}</a><a href="#kilder">${tx('Kilder','Sources')}</a><a href="../index.html">${tx('Jagten · også GPS-løb','Jagten · GPS hunts too')}</a><button class="home-install" id="install" hidden>${tx('Hent app','Install app')}</button></div></nav>
    <main class="home-v2-main"><section class="home-v2-hero"><div class="home-v2-pitch"><p class="home-kicker">${tx('Spil sammen','Play together')} · ${BANK.length.toLocaleString(numberLocale())} ${tx('spørgsmål','questions')}</p><h1>${tx('Quiz sammen.','Quiz together.')}</h1><p class="home-v2-tagline">${tx('På tv eller telefon.','On TV or phone.')}</p><p>${tx('Vælg en hurtig quiz, udfordr en ven eller saml alle om Tidslinjen.','Play a quick quiz, challenge a friend, or bring everyone together for the Timeline.')}</p><div class="home-v2-actions"><button class="home-primary home-v2-primary" data-m="host">${tx('Start et spil for selskabet','Start a group game')} <span>→</span></button><button class="home-ghost" data-m="dag">${tx('Dagens quiz','Daily quiz')}</button></div></div>
      <form class="home-join" id="home-join-form"><div><p class="home-kicker">${tx('Deltag i et spil','Join a game')}</p><h2>${tx('Deltag i et spil','Join a game')}</h2><p>${tx(...ROOM_CODE_LABEL)}</p></div><label class="visually-hidden" for="home-join-code">${tx(...ROOM_CODE_LABEL)}</label><input id="home-join-code" name="kode" type="text" maxlength="4" autocapitalize="characters" autocomplete="off" inputmode="text" pattern="[A-Za-z0-9]{4}" value="${prefill}" placeholder="ABCD" aria-describedby="home-join-error"><div class="home-join-actions"><button class="home-primary" type="submit">${tx('Deltag','Join')}</button><button class="home-ghost" type="button" id="home-scan">${tx('Scan QR-kode','Scan QR code')}</button></div><p id="home-join-error" class="home-join-error" role="alert" hidden></p><button class="home-custom-code" type="button" data-m="custom-play">${tx(...USER_QUIZ_CODE_LABEL)}</button></form></section>
    <nav class="home-game-shortcuts" aria-label="${tx('Spiltyper','Game modes')}"><a href="#alene">${tx('Alene','Solo')}</a><a href="#to">${tx('To spillere','Two players')}</a><a href="#selskab">${tx('Selskab','Group play')}</a></nav>
    <section class="home-daily-card"><span class="home-daily-icon" aria-hidden="true">☀</span><div><b>${tx('Dagens quiz','Daily quiz')}</b><small>${dailyStatus}</small></div><button class="home-primary" data-m="dag">${tx('Spil','Play')} →</button></section>
    <section class="home-together" id="selskab"><header id="spiltyper"><p class="home-kicker">${tx('Spil sammen','Play together')}</p><h2>${tx('Selskabsspil med plads til alle','Group games everyone can join')}</h2></header><div class="home-feature-grid"><button class="home-feature home-feature-live" data-m="host"><span class="home-art home-art-live" aria-hidden="true"><i></i><i></i><i></i></span><b>${tx('Live-quiz','Live quiz')}</b><small>${tx('Alle svarer på deres egen telefon – på storskærm.','Everyone answers on their phone, with the game on the big screen.')}</small></button><button class="home-feature home-feature-timeline" data-m="timeline" ${!live?'disabled':''}><span class="home-art home-art-timeline" aria-hidden="true"><i>1849</i><b>→</b><i>1945</i><b>→</b><i>1989</i></span><b>${tx('Tidslinjen','The Timeline')} <em>${tx('NY','NEW')}</em></b><small>${tx('Placér begivenheder sammen, og gæt årstallet.','Place events together and guess the year.')}</small></button></div></section>
    <section class="home-groups home-v2-groups"><article class="home-group" id="alene"><h2>${tx('Alene','Solo')}</h2><div class="home-mode-list"><button class="home-mode home-mode-daily" data-m="dag"><span class="home-mode-icon">☀</span><span class="home-mode-copy"><b>${tx('Dagens quiz','Daily quiz')}</b><small>${dailyStatus}</small></span><span class="home-mode-arrow">›</span></button>${mode('traen','◉',tx('Træning','Practice'),tx('Vælg emner og sværhedsgrad','Choose topics and difficulty'))}${mode('surv','♥','Survival',best?tx(`Personlig rekord: ${best}`,`Personal best: ${best}`):tx('Ét forkert svar, og spillet er slut','One wrong answer ends the run'))}</div></article>
      <article class="home-group" id="to"><h2>${tx('To spillere','Two players')}</h2><div class="home-mode-list">${mode('duel','⇄',tx('Duel på én telefon','Pass-and-play duel'),tx('Send telefonen frem og tilbage','Pass the phone back and forth'))}${mode('udfordr','✉',tx('Udfordr en ven','Challenge a friend'),tx('Send et link – spil de samme spørgsmål','Send a link and play the same questions'))}</div></article>
      <article class="home-group"><h2>${tx('Lav selv og læs op','Create and read aloud')}</h2><div class="home-mode-list">${mode('builder','✎',tx('Lav din egen quiz','Create your own quiz'),tx('Til venner, skole eller fest','For friends, school, or a party'))}<button class="home-mode" id="home-read-aloud"><span class="home-mode-icon">♫</span><span class="home-mode-copy"><b>${tx('Læs op','Read aloud')}</b><small>${tx('Spørg løs eller Quizmaster – ingen ekstra skærme','Read aloud or host a Quizmaster game')}</small></span><span class="home-mode-arrow">›</span></button></div></article></section>
    <section class="home-how home-v2-how" id="saadan"><div class="home-how-copy"><p class="home-kicker">${tx('Sådan spiller du','How to play')}</p><h2>${tx('Nemt at komme i gang.','Easy to get started.')}</h2><p>${tx('Vælg et spil, del koden eller QR-koden, og lad alle være med fra deres egen telefon.','Choose a game, share the code or QR, and let everyone join from their phone.')}</p></div><div class="home-steps"><div><span>01</span><p><strong>${tx('Vælg spiltype','Choose a game')}</strong><small>${tx('Quiz, Tidslinjen eller et spil alene.','Quiz, Timeline, or a solo game.')}</small></p></div><div><span>02</span><p><strong>${tx('Deltag med kode eller QR','Join with a code or QR')}</strong><small>${tx('Alle kan spille på deres eget sprog.','Everyone can play in their own language.')}</small></p></div><div><span>03</span><p><strong>${tx('Spil sammen','Play together')}</strong><small>${tx('Svar, følg stillingen og spil igen.','Answer, follow the scores, and play again.')}</small></p></div></div></section></main>
    <footer class="home-footer" id="kilder"><a class="home-logo" href="#">Quizjagten</a><div><p>${tx('Nogle spørgsmål er oversat og bearbejdet fra','Some questions are translated and adapted from')} <a href="https://the-trivia-api.com/" target="_blank" rel="noopener noreferrer">The Trivia API</a> ${tx('under','under')} <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC 4.0</a>.</p><p><a href="https://psch.dk/?v=quiz" target="_blank" rel="noopener noreferrer">${tx('Spørgsmål er hentet fra psch.dk - Trivia Quizdatabase','Questions sourced from psch.dk - Trivia Quizdatabase')}</a></p><p><a href="../index.html">${tx('Jagten · også GPS-løb','Jagten · GPS hunts too')}</a></p><p class="privacy-note">${tx('Vi bruger ingen annoncecookies eller annoncetrackere. Spillernavne gemmes kun lokalt i op til 12 timer. Aggregeret statistik og tekniske fejl sendes til Supabase, som også behandler almindelige forbindelsesmetadata.','We use no advertising cookies or ad trackers. Player names are stored locally for up to 12 hours. Aggregate usage statistics and technical errors are sent to Supabase, which also processes standard connection metadata.')}</p><small>${esc(CFG.APP_VERSION||'')}</small></div></footer></div>`);
  document.querySelector('.home-mode-daily')?.remove();
  const heroSecondary=document.querySelector('.home-v2-actions [data-m="dag"]');
  if(heroSecondary){heroSecondary.textContent=tx('Sådan spiller du','How to play');heroSecondary.removeAttribute('data-m');heroSecondary.onclick=()=>document.querySelector('#saadan')?.scrollIntoView({behavior:'smooth'});}
  document.querySelector('.home-join .home-kicker')?.remove();
  const homeKicker=document.querySelector('.home-v2-pitch .home-kicker');
  if(homeKicker)homeKicker.textContent=`${tx('Gratis · uden login','Free · no account')} · ${BANK.length.toLocaleString(numberLocale())} ${tx('spørgsmål','questions')}`;
  const routes={dag:dagens,traen:traening,surv:survival,duel:duelSetup,udfordr:udfordrSetup,builder:()=>{location.href='builder.html';},'custom-play':()=>window.QJCustomQuizPlay.entry({language:quizLanguage}),host:()=>liveHostSetup(),timeline:()=>liveHostSetup(null,'timeline')};
  document.querySelectorAll('[data-m]').forEach(button=>button.addEventListener('click',()=>{if(button.disabled)return;routes[button.dataset.m]?.();}));
  document.querySelectorAll('[data-lang]').forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.lang;if(next===quizLanguage)return;quizLanguage=next;document.documentElement.lang=next;store.set('quizjagten-language',next);ALL=next==='en'?BANK_EN:BANK_DA;BANK=ALL.filter(q=>isPlayableStatus(q.status));BANK_MC=BANK.filter(q=>q.type!=='fri');home();}));
  $('#home-join-code').addEventListener('input',event=>{event.target.value=event.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);});
  $('#home-join-form').addEventListener('submit',event=>{event.preventDefault();const code=$('#home-join-code').value.trim().toUpperCase();if(code.length!==4){$('#home-join-error').hidden=false;$('#home-join-error').textContent=tx('Skriv en kode på fire tegn.','Enter a four-character code.');return;}liveJoin(code);});
  $('#home-scan').onclick=scanLiveQr;
  $('#home-read-aloud').onclick=()=>{const txDialog=(da,english)=>quizLanguage==='en'?english:da,dialog=document.createElement('dialog');dialog.className='home-read-dialog';dialog.innerHTML=`<form method="dialog"><button class="home-dialog-close" aria-label="${txDialog('Luk','Close')}">×</button></form><p class="home-kicker">${txDialog('Vælg oplæsning','Choose a read-aloud mode')}</p><h2>${txDialog('Læs op','Read aloud')}</h2><button class="home-mode" data-read="spoerg"><span class="home-mode-icon">?</span><span class="home-mode-copy"><b>${txDialog('Spørg løs','Read aloud')}</b><small>${txDialog('Læs spørgsmål op, og svar frit','Read questions and answer freely')}</small></span></button><button class="home-mode" data-read="qm"><span class="home-mode-icon">♫</span><span class="home-mode-copy"><b>Quizmaster</b><small>${txDialog('Værten læser op for gruppen','The host reads questions to the group')}</small></span></button>`;document.body.append(dialog);dialog.showModal();dialog.querySelectorAll('[data-read]').forEach(button=>button.onclick=()=>{dialog.close();dialog.remove();(button.dataset.read==='spoerg'?spoergSetup:quizmasterSetup)();});dialog.addEventListener('close',()=>dialog.remove(),{once:true});};
  const installBtn=$('#install');if(!isStandalone()){installBtn.hidden=false;installBtn.onclick=showInstallPopup;}
}

function trainingProgressSnapshot() {
  const answers = store.get(TOPIC_PROGRESS_KEY, []), result = {};
  for (const [topic, name] of Object.entries(KAT)) {
    const recent = answers.filter(answer => answer.topic === topic).slice(-30);
    const correct = recent.filter(answer => answer.ok).length, accuracy = recent.length ? Math.round(correct / recent.length * 100) : 0;
    const level = recent.length < 5 ? 0 : accuracy >= 85 ? 2 : accuracy >= 60 ? 1 : 0;
    result[topic] = { topic, name, attempts: recent.length, correct, accuracy, level, label: ['Begynder', 'Kender', 'Ekspert'][level] };
  }
  return result;
}
function trainingProgressMarkup(progress = trainingProgressSnapshot()) {
  return `<div class="training-progress-grid">${Object.values(progress).map(item => {
    const circumference = 2 * Math.PI * 27, offset = circumference * (1 - item.accuracy / 100);
    return `<article class="training-topic level-${item.level}"><div class="training-ring"><svg viewBox="0 0 64 64" role="img" aria-label="${esc(item.name)}: ${item.accuracy}%"><circle class="ring-track" cx="32" cy="32" r="27"/><circle class="ring-value" cx="32" cy="32" r="27" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/><text x="32" y="36" text-anchor="middle">${item.attempts ? `${item.accuracy}%` : '–'}</text></svg></div><div><b>${esc(item.name)}</b><span>${item.label}</span><small>${item.attempts ? `${item.correct}/${item.attempts} rigtige · seneste ${item.attempts}` : 'Ingen svar endnu'}</small></div></article>`;
  }).join('')}</div>`;
}
function traening() {
  const progressBefore = trainingProgressSnapshot();
  render(`<div class="screen">${topbar()}<h1 class="title">Træning</h1>
    <p class="lead">Point efter sværhedsgrad: Let 1, Middel 2, Svær 3, Ekspert 5.</p>
    <section class="training-progress"><h2>Dine fremskridt pr. emne</h2><p>Grundniveau starter efter fem svar. Kender: mindst 60 % rigtige. Ekspert: mindst 85 %.</p>${trainingProgressMarkup(progressBefore)}</section>
    ${setupFields()}<button class="btn primary" id="go">Start</button></div>`);
  bindSetup();
  $('#go').onclick = async () => {
    const s = readSetup();
    const qs = pickSet(s);
    if (!qs.length) return toast('Ingen spørgsmål passer – vælg flere emner');
    rememberQuestions(qs);
    let score = 0; const res = [];
    for (let i = 0; i < qs.length; i++) {
      const r = await ask(qs[i], { head: topbar(`${i + 1} af ${qs.length}`, `${score} p`, i / qs.length * 100), next: i === qs.length - 1 ? 'Se resultat' : 'Næste' });
      if (r.ok) score += POINT[qs[i].niveau];
      res.push(r);
    }
    const max = qs.reduce((a, q) => a + POINT[q.niveau], 0);
    const progressAfter = trainingProgressSnapshot();
    const improved = Object.keys(KAT).map(topic => progressAfter[topic]).filter(item => item.level > progressBefore[item.topic].level);
    render(`<div class="screen">${topbar()}<h1 class="title">Færdig</h1>
      <div class="big-score">${score}</div><p class="lead">af ${max} mulige point · ${res.filter(r => r.ok).length} af ${qs.length} rigtige</p>
      <section class="training-progress training-progress-result"><h2>${improved.length ? 'Emner, der steg' : 'Dine fremskridt pr. emne'}</h2><p>${improved.length ? improved.map(item => `${esc(item.name)}: ${progressBefore[item.topic].label} → ${item.label}`).join(' · ') : 'Fortsæt med at øve – niveauerne opdateres ud fra dine seneste 30 svar pr. emne.'}</p>${trainingProgressMarkup(progressAfter)}</section>
      ${recap(res)}<button class="btn primary" id="again">Spil igen</button><button class="btn" data-home>Til forsiden</button></div>`);
    $('#again').onclick = traening;
  };
}

/* ---------- Dagens quiz ---------- */
async function dagens() {
  const key = 'dag-' + today();
  const done = store.get(key);
  if (done) return dagResultat(done);
  const qs = dailyQuestions();
  rememberQuestions(qs);
  const optRnd = rngFrom('svar-' + today());
  const res = [];
  for (let i = 0; i < qs.length; i++) {
    const ok = res.filter(r => r.ok).length;
    res.push(await ask(qs[i], { rnd: optRnd, head: topbar(`Dagens quiz · ${i + 1} af ${qs.length}`, `${ok} ✓`, i / qs.length * 100), next: i === qs.length - 1 ? 'Se resultat' : 'Næste' }));
  }
  const r = { n: res.length, ok: res.filter(x => x.ok).length, bits: res.map(x => x.ok ? 1 : 0).join(''), ids: qs.map(q => q.id) };
  store.set(key, r);
  dagResultat(r);
}
function dailyQuestions(offset = 0) {
  const date = today(offset).split('-').map(Number);
  const dayIndex = Math.max(0, Math.floor((Date.UTC(date[0], date[1] - 1, date[2]) - Date.UTC(2025, 0, 1)) / 86400000));
  const levels = levelsFor(10), byLevel = new Map();
  for (const level of new Set(levels)) {
    const pool = shuffle(BANK_MC.filter(q => q.niveau === level), rngFrom(`daily-cycle-v1-${level}`));
    const perDay = levels.filter(n => n === level).length;
    const cycleLength = Math.floor(pool.length / perDay);
    const start = (dayIndex % cycleLength) * perDay;
    const chosen = pool.slice(start, start + perDay);
    byLevel.set(level, chosen);
  }
  return levels.map(level => byLevel.get(level).shift()).filter(Boolean);
}
function dagStreak() {
  let n = 0; while (store.get('dag-' + today(-n))) n++;
  return n;
}
function dagResultat(r) {
  const grid = [...r.bits].map(b => b === '1' ? '🟩' : '🟥').join('');
  const streak = dagStreak();
  const text = `${CFG.APP_NAVN} #${streak} · ${r.ok}/${r.n}\n${grid}\n${location.origin + location.pathname}`;
  const qs = (r.ids || []).map(id => ALL.find(q => q.id === id)).filter(Boolean);
  render(`<div class="screen">${topbar()}<h1 class="title">Dagens quiz</h1>
    <div class="big-score">${r.ok}/${r.n}</div>
    <p class="lead">${streak > 1 ? `${streak} dage i træk. ` : ''}Nye spørgsmål i morgen.</p>
    <div class="grid-share">${grid}</div>
    <button class="btn primary" id="share">Del resultat</button>
    ${qs.length ? recap(qs.map((q, i) => ({ q, ok: r.bits[i] === '1' }))) : ''}
    <button class="btn" data-home>Til forsiden</button></div>`);
  $('#share').onclick = () => shareText(text, 'Resultatet er kopieret');
}
async function shareText(text, copiedMsg = 'Kopieret') {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast(copiedMsg); } catch { prompt('Kopiér teksten:', text); }
}

/* ---------- Survival ---------- */
function survivalCourse(streak, best) {
  const scale = Math.max(5, streak, best), position = Math.min(100, streak / scale * 100), record = Math.min(100, best / scale * 100);
  return `<section class="survival-course" aria-label="Fremskridt ${streak}, rekord ${best}"><div class="survival-course-labels"><span>${streak} trin</span><span>Rekord ${best}</span></div><div class="survival-course-track"><i class="survival-record-line" style="left:${record}%" title="Din rekord"></i><b class="survival-rocket" style="left:${position}%" aria-hidden="true">🚀</b></div></section>`;
}
function playSurvivalHeartbeat() {
  try {
    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextType) return;
    const context = new AudioContextType(); context.resume?.().catch(() => {});
    [0, .22].forEach(delay => {
      const oscillator = context.createOscillator(), gain = context.createGain(), start = context.currentTime + delay;
      oscillator.type = 'sine'; oscillator.frequency.value = 62; gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(.035, start + .025); gain.gain.exponentialRampToValueAtTime(.0001, start + .16);
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(start); oscillator.stop(start + .17);
    });
    setTimeout(() => context.close().catch(() => {}), 650);
  } catch { /* lyd kan være slået fra i browseren */ }
}
function survival() {
  const best = store.get('surv-best', 0);
  render(`<div class="screen">${topbar()}<h1 class="title">Survival</h1>
    <p class="lead">Svar rigtigt så længe du kan. For hver 3 rigtige bliver det sværere. Ét forkert svar, og spillet slutter.</p>
    <div class="big-score">${best}</div><p class="lead">din rekord</p>${survivalCourse(0, best)}
    <button class="btn primary" id="go">Start</button></div>`);
  $('#go').onclick = async () => {
    let streak = 0; const used = new Set(); let last = null;
    while (true) {
      const lv = Math.min(4, 1 + Math.floor(streak / 3));
      const nearRecord = best > streak && best - streak <= 2;
      document.body.classList.toggle('survival-near-record', nearRecord);
      if (nearRecord) playSurvivalHeartbeat();
      const q = pick({ niv: lv, n: 1, exclude: used })[0] || pick({ n: 1, exclude: used })[0];
      if (!q) break;
      used.add(q.id);
      used.add(questionTextKey(q));
      rememberQuestions([q]);
      last = await ask(q, { head: `${topbar(`Survival · ${difficultyName(lv)}`, `${streak} ${quizLanguage === 'en' ? 'in a row' : 'i træk'}`)}${survivalCourse(streak, best)}`, next: ok => ok ? 'Næste' : 'Se resultat' });
      if (!last.ok) break;
      streak++;
    }
    document.body.classList.remove('survival-near-record');
    const nyRekord = streak > best;
    if (nyRekord) store.set('surv-best', streak);
    const confetti = nyRekord ? `<div class="survival-confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--delay:${(i % 9) * .08}s;--hue:${(i * 47) % 360}"></i>`).join('')}</div>` : '';
    render(`<div class="screen survival-finish ${nyRekord ? 'new-record' : 'game-over'}">${confetti}${topbar()}<h1 class="title">${nyRekord ? 'Ny rekord' : 'Slut'}</h1>
      ${nyRekord ? '<p class="survival-record-banner" role="status">Ny rekord – stærkt gået!</p>' : ''}
      ${survivalCourse(streak, nyRekord ? streak : best)}
      <div class="big-score">${streak}</div><p class="lead">rigtige i træk${nyRekord ? '' : ` · rekord ${best}`}</p>
      ${last && !last.ok ? `<p class="explain">Svaret var: ${esc(last.q.korrekt)}</p>` : ''}
      ${!last || last.ok ? '<p class="explain">Du har besvaret alle spørgsmål i banken!</p>' : ''}
      <button class="btn primary" id="again">Prøv igen</button><button class="btn" data-home>Til forsiden</button></div>`);
    $('#again').onclick = survival;
  };
}

/* ---------- Spørg løs (oplæsning uden svarmuligheder) ---------- */
const playerRow = (p, i) => `<div class="row" style="margin-bottom:8px">
  <input type="text" maxlength="20" placeholder="Navn" value="${esc(p.name)}" aria-label="Spiller ${i + 1}">
  <select aria-label="Sværhedsgrad for spiller ${i + 1}">${[['std', 'Som valgt'], ['1', 'Let'], ['2', 'Middel'], ['3', 'Svær'], ['4', 'Ekspert']]
    .map(([v, l]) => `<option value="${v}" ${v === p.niv ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;

function spoergSetup() {
  const savedState = store.get('spoerg-sidst', { players: [], manualCounter: false });
  const saved = Array.isArray(savedState) ? savedState : (savedState.players || []);
  const manualCounter = !Array.isArray(savedState) && !!savedState.manualCounter;
  render(`<div class="screen">${topbar()}<h1 class="title">Spørg løs</h1>
    <p class="lead">Du læser spørgsmålet højt, og der svares frit uden svarmuligheder. Kun du ser svaret.</p>
    ${setupFields({ count: false })}
    <div class="field"><span class="lbl">Spillere eller hold (valgfrit)</span>
      <div id="pl">${saved.map(playerRow).join('')}</div>
      <div class="row"><button class="btn" id="add">Tilføj spiller</button><button class="btn" id="rem">Fjern</button></div>
      <label class="manual-counter-option"><input id="manual-counter" type="checkbox" ${manualCounter ? 'checked' : ''}> Vis +1-tæller ved hver spiller</label>
      <p class="hint">Uden spillere er der hverken tur eller point – bare spørgsmål og svar. Med spillere holder appen styr på, hvis tur det er, og hver kan have sin egen sværhedsgrad.</p></div>
    <button class="btn primary" id="go">Start</button></div>`);
  bindSetup();
  const rows = () => $$('#pl .row');
  $('#add').onclick = () => { if (rows().length < 10) $('#pl').insertAdjacentHTML('beforeend', playerRow({ name: '', niv: 'std' }, rows().length)); };
  $('#rem').onclick = () => rows().at(-1)?.remove();
  $('#go').onclick = () => {
    const players = rows().map((r, i) => ({
      name: r.querySelector('input').value.trim() || `Spiller ${i + 1}`,
      niv: r.querySelector('select').value, score: 0, right: 0, asked: 0
    }));
    store.set('spoerg-sidst', { players: players.map(p => ({ name: p.name, niv: p.niv })), manualCounter: $('#manual-counter').checked });
    spoergPlay(readSetup(), players, $('#manual-counter').checked);
  };
}

function spoergPlay(s, players, manualCounter = false) {
  const used = new Set(), scored = players.length > 0;
  let turn = 0, asked = 0;
  keepAwake();

  function show() {
    const p = scored ? players[turn] : null;
    const niv = p && p.niv !== 'std' ? +p.niv : s.niv;
    const q = pick({ kat: s.kat, niv, n: 1, exclude: used, alle: true })[0];
    if (!q) { toast('Der er ikke flere spørgsmål med de valg'); return finish(); }
    used.add(q.id);
    used.add(questionTextKey(q));
    rememberQuestions([q]);
    const board = scored ? `<div class="teams">${players.map((x, i) =>
      `<span class="team ${i === turn ? 'turn' : ''} ${manualCounter ? 'has-counter' : ''}"><span>${esc(x.name)}<b class="score-value" id="score-value-${i}">${x.score}</b></span>${manualCounter ? `<button class="counter-plus" data-player="${i}" type="button" aria-label="Giv ${esc(x.name)} ét point">+1</button>` : ''}</span>`).join('')}</div>` : '';
    render(`<div class="screen">${topbar(scored ? '' : `Spørgsmål ${asked + 1}`)}${board}
      ${p ? `<p class="turnlbl">Spørgsmål til</p><h2 class="turnname">${esc(p.name)}</h2>` : ''}
      <div class="qmeta"><span>${esc(categoryName(q.kategori))}${scored ? ` · ${POINT[q.niveau]} ${quizLanguage === 'en' ? 'points' : 'point'}` : ''}</span>${dots(q.niveau)}</div>
      <h2 class="question">${esc(q.spoergsmaal)}</h2>
      <div id="hintbox"></div>
      <div id="after"><button class="btn primary" id="show">Vis svar</button>
        <div class="row">${q.type === 'mc' ? '<button class="btn" id="hint">Hjælp: vis svarmuligheder</button>' : ''}<button class="btn" id="skip">Spring over</button></div></div>
      ${scored ? '<button class="btn ghost" id="end">Afslut og se stilling</button>' : ''}</div>`);

    if (manualCounter) $$('.counter-plus').forEach(button => button.onclick = () => {
      const playerIndex = Number(button.dataset.player), player = players[playerIndex];
      if (!player) return;
      player.score++;
      const value = $(`#score-value-${playerIndex}`); if (value) value.textContent = String(player.score);
    });

    let hint = false;
    if ($('#hint')) $('#hint').onclick = () => {
      hint = true;
      $('#hintbox').innerHTML = `<ul class="hintlist">${optionsFor(q).opts.map((o, i) =>
        `<li><span aria-hidden="true">${SHAPES[i]}</span> ${esc(o)}</li>`).join('')}</ul>`;
      $('#hint').remove();
    };
    $('#skip').onclick = show; // samme spiller får et nyt spørgsmål
    if ($('#end')) $('#end').onclick = finish;
    $('#show').onclick = () => {
      const pts = hint ? Math.ceil(POINT[q.niveau] / 2) : POINT[q.niveau];
      asked++;
      $('#after').innerHTML = `<div class="answer">${esc(q.korrekt)}</div><p class="explain">${esc(q.forklaring)}</p>
        ${scored ? `<div class="row"><button class="btn ok" id="right">Rigtigt +${pts}</button><button class="btn no" id="wrong">Forkert</button></div>`
          : '<button class="btn primary" id="next">Næste spørgsmål</button>'}${reportHtml()}`;
      bindReport(q);
      const advance = ok => {
        if (p) {
          p.asked++; if (ok) { p.score += pts; p.right++; }
          if (!hint) logAnswer(q.id, ok);
          turn = (turn + 1) % players.length;
        }
        show();
      };
      if (scored) { $('#right').onclick = () => advance(true); $('#wrong').onclick = () => advance(false); }
      else $('#next').onclick = () => advance(false);
    };
  }

  function finish() {
    releaseWake();
    if (!scored) return goHome();
    scheduleInstallPopup(true);
    const order = [...players].sort((a, b) => b.score - a.score);
    const tie = order.length > 1 && order[0].score === order[1].score;
    render(`<div class="screen">${topbar()}<h1 class="title">${tie ? 'Uafgjort' : `${esc(order[0].name)} fører`}</h1>
      <ol class="board">${order.map(x => `<li>${esc(x.name)}<span class="g" style="color:var(--daemp)">${x.right} af ${x.asked} rigtige</span><span class="p">${x.score}</span></li>`).join('')}</ol>
      <button class="btn primary" id="cont">Fortsæt spillet</button><button class="btn" id="new">Nyt spil</button><button class="btn" data-home>Til forsiden</button></div>`);
    $('#cont').onclick = () => { keepAwake(); show(); };
    $('#new').onclick = spoergSetup;
  }
  show();
}

/* ---------- Duel på én telefon ---------- */
const nivOpts = sel => [['mix', 'Blandet'], ['1', 'Let'], ['2', 'Middel'], ['3', 'Svær'], ['4', 'Ekspert']]
  .map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${l}</option>`).join('');

function duelSetup(prev) {
  const p = prev || store.get('duel-sidst', { names: ['', ''], nivs: ['mix', 'mix'], rounds: '5' });
  render(`<div class="screen">${topbar()}<h1 class="title">Duel på én telefon</h1>
    <p class="lead">Hver spiller vælger sin egen sværhedsgrad. Alle rigtige svar giver 1 point – så kan børn og voksne dyste fair.</p>
    ${[0, 1].map(i => `<div class="field"><label for="n${i}">Spiller ${i + 1}</label>
      <div class="row"><input type="text" id="n${i}" maxlength="16" placeholder="Navn" value="${esc(p.names[i])}">
      <select id="l${i}" aria-label="Sværhedsgrad for spiller ${i + 1}">${nivOpts(p.nivs[i])}</select></div></div>`).join('')}
    <div class="field"><span class="lbl">Runder</span>${seg('n', [['3', '3'], ['5', '5'], ['10', '10']], p.rounds)}</div>
    <button class="btn primary" id="go">Start duel</button></div>`);
  bindSetup();
  $('#go').onclick = () => {
    const cfg = {
      names: [0, 1].map(i => $('#n' + i).value.trim() || `Spiller ${i + 1}`),
      nivs: [0, 1].map(i => $('#l' + i).value),
      rounds: segVal('n')
    };
    store.set('duel-sidst', cfg);
    duelPlay(cfg);
  };
}
function handoff(name, sub, playerIndex) {
  return new Promise(res => {
    render(`<div class="screen handoff-screen player-${playerIndex}">${topbar()}<div class="handoff"><p>Giv telefonen til</p><h1>${esc(name)}</h1>
      <button class="btn primary" id="ready">Jeg er klar</button><p style="margin-top:16px">${esc(sub)}</p></div></div>`);
    $('#ready').onclick = res;
  });
}
function duelTugMarkup(names, score, history = []) {
  const total = score[0] + score[1], position = Math.max(12, Math.min(88, 50 + (total ? (score[0] - score[1]) / total * 38 : 0)));
  const track = (scores, index, replay = false) => {
    const sum = scores[0] + scores[1], end = Math.max(12, Math.min(88, 50 + (sum ? (scores[0] - scores[1]) / sum * 38 : 0)));
    return `<div class="duel-tug-track ${replay ? 'duel-replay-track' : ''}"><span class="duel-tug-mid"></span><i class="duel-tug-rope" ${replay ? `style="--duel-end:${end}%;--duel-delay:${index * 100}ms"` : `style="left:${position}%"`}></i></div>`;
  };
  return `<section class="duel-tug" aria-label="${esc(names[0])} ${score[0]} – ${score[1]} ${esc(names[1])}"><div class="duel-tug-names"><span>${esc(names[0])}<b>${score[0]}</b></span><small>mod</small><span>${esc(names[1])}<b>${score[1]}</b></span></div>${track(score, 0)}${history.length ? `<div class="duel-replay" aria-label="Genafspilning af tovtrækket"><h2>Sådan gik tovtrækket</h2>${history.map((item, index) => `<div class="duel-replay-turn"><span>${esc(names[item.player])}</span>${track(item.score, index, true)}<b>${item.score[0]}–${item.score[1]}</b></div>`).join('')}</div>` : ''}</section>`;
}
async function duelPlay(cfg) {
  const R = +cfg.rounds, score = [0, 0], used = new Set(), history = [];
  for (let r = 0; r < R; r++) {
    for (let p = 0; p < 2; p++) {
      await handoff(cfg.names[p], `Runde ${r + 1} af ${R} · ${score[0]}–${score[1]}`, p);
      const niv = cfg.nivs[p] === 'mix' ? levelsFor(R)[r] : +cfg.nivs[p];
      const q = pick({ niv, n: 1, exclude: used })[0] || pick({ n: 1, exclude: used })[0];
      if (!q) { toast('Ikke flere spørgsmål'); break; }
      used.add(q.id);
      used.add(questionTextKey(q));
      rememberQuestions([q]);
      const res = await ask(q, { head: `${topbar(`${esc(cfg.names[p])} · runde ${r + 1}`, `${score[0]}–${score[1]}`)}${duelTugMarkup(cfg.names, score)}` });
      if (res.ok) score[p]++;
      history.push({ player: p, score: [...score] });
    }
  }
  const winner = score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1;
  render(`<div class="screen duel-final">${topbar()}<h1 class="title">${winner === null ? 'Uafgjort' : `${esc(cfg.names[winner])} vinder`}</h1>
    ${duelTugMarkup(cfg.names, score, history)}
    <div class="versus"><div><div class="s">${score[0]}</div><div class="n">${esc(cfg.names[0])}</div></div><div class="vs">mod</div>
    <div><div class="s">${score[1]}</div><div class="n">${esc(cfg.names[1])}</div></div></div>
    <button class="btn primary" id="again">Omkamp</button><button class="btn" id="setup">Ret indstillinger</button><button class="btn" data-home>Til forsiden</button></div>`);
  $('#again').onclick = () => duelPlay(cfg);
  $('#setup').onclick = () => duelSetup(cfg);
}

/* ---------- Udfordr en ven (via link, ingen server) ---------- */
function udfordrSetup() {
  render(`<div class="screen">${topbar()}<h1 class="title">Udfordr en ven</h1>
    <p class="lead">Du spiller 10 spørgsmål og får et link. Din ven får præcis de samme spørgsmål – og så sammenligner I.</p>
    <div class="field"><label for="nm">Dit navn</label><input type="text" id="nm" maxlength="16" value="${esc(store.get('navn', ''))}"></div>
    <div class="field"><span class="lbl">Sværhedsgrad</span>${seg('niv', [['mix', 'Blandet'], ['1', 'Let'], ['2', 'Middel'], ['3', 'Svær'], ['4', 'Ekspert']], 'mix')}</div>
    <button class="btn primary" id="go">Start</button></div>`);
  bindSetup();
  $('#go').onclick = async () => {
    const name = $('#nm').value.trim() || 'En ven'; store.set('navn', name);
    const niv = segVal('niv');
    const qs = pickSet({ kat: null, niv: niv === 'mix' ? null : +niv, n: 10 });
    rememberQuestions(qs);
    const ids = qs.map(q => q.id);
    const result = await playChallenge(qs, ids, `${esc(name)} udfordrer`);
    const link = challengeLink({ duel: ids.join(','), fra: name, r: result.bits, t: result.times.join(',') });
    render(`<div class="screen">${topbar()}<h1 class="title">Send udfordringen</h1>
      <div class="big-score">${count(result.bits)}/${ids.length}</div><p class="lead">Kan din ven slå det?</p>
      <button class="btn primary" id="share">Send link</button><button class="btn" data-home>Til forsiden</button></div>`);
    $('#share').onclick = () => shareText(`${name} har fået ${count(result.bits)}/${ids.length} i ${CFG.APP_NAVN}. Kan du slå det?\n${link}`, 'Linket er kopieret');
  };
}
const count = bits => [...bits].filter(b => b === '1').length;
function challengeLink(params) { return location.origin + location.pathname + '?' + new URLSearchParams(params).toString(); }
function challengeTimes(value) { if (!value) return []; return String(value).split(',').slice(0, 30).map(item => { const time = item.trim() ? Number(item) : NaN; return Number.isFinite(time) && time >= 0 && time <= 300000 ? Math.round(time) : null; }); }
function challengeGhost(friendName, ownBit, friendBit, ownMs, friendMs, index, total) {
  const fastest = friendMs == null ? 'Ingen svartid fra vennen' : ownMs < friendMs ? 'Du var hurtigst' : ownMs > friendMs ? `${friendName} var hurtigst` : 'Samme svartid';
  return new Promise(resolve => {
    render(`<div class="screen"><div class="challenge-ghost"><p class="home-kicker">SPØRGSMÅL ${index + 1}</p><h1>${ownBit === '1' ? 'Dit svar var rigtigt' : 'Dit svar var forkert'}</h1><div class="challenge-ghost-cards"><article><b>Dig</b><span class="${ownBit === '1' ? 'ok' : 'no'}">${ownBit === '1' ? '✓ Rigtigt' : '✕ Forkert'}</span><small>${(ownMs / 1000).toFixed(2)} s</small></article><article><b>${esc(friendName)}</b><span class="${friendBit === '1' ? 'ok' : 'no'}">${friendBit === '1' ? '✓ Rigtigt' : friendBit === '0' ? '✕ Forkert' : '– Intet svar'}</span><small>${friendMs == null ? '–' : `${(friendMs / 1000).toFixed(2)} s`}</small></article></div><p class="challenge-fastest">${esc(fastest)}</p><button class="btn primary" id="ghost-next">${index + 1 === total ? 'Se resultat' : 'Næste spørgsmål'}</button></div></div>`);
    $('#ghost-next').onclick = resolve;
  });
}
async function shareChallengeResult(ids, a, aBits, b, bBits) {
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1080;
  const ctx = canvas.getContext('2d'), bg = ctx.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, '#0b0d14'); bg.addColorStop(1, '#211d43'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#f2c94c'; ctx.font = '900 32px Syne, sans-serif'; ctx.fillText('QUIZJAGTEN', 64, 78);
  ctx.fillStyle = '#f5f6fa'; ctx.font = '900 52px Syne, sans-serif'; ctx.fillText('Udfordring', 64, 158);
  ctx.fillStyle = '#a5aec3'; ctx.font = '700 18px Inter, sans-serif'; ctx.fillText(new Intl.DateTimeFormat('da-DK', { dateStyle: 'long' }).format(new Date()), 66, 198);
  const sa = count(aBits), sb = count(bBits), names = [a, b], scores = [sa, sb], bits = [aBits, bBits];
  names.forEach((name, index) => { const x = 64 + index * 500; ctx.fillStyle = '#1a1d29'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, 240, 450, 150, 18) : ctx.rect(x, 240, 450, 150); ctx.fill(); ctx.fillStyle = '#f2c94c'; ctx.font = '800 26px Inter, sans-serif'; ctx.fillText(String(name).slice(0, 20), x + 24, 292); ctx.fillStyle = '#f5f6fa'; ctx.font = '900 60px Syne, sans-serif'; ctx.fillText(`${scores[index]}/${ids.length}`, x + 24, 360); });
  ctx.fillStyle = '#f5f6fa'; ctx.font = '800 24px Inter, sans-serif'; ctx.fillText('Rigtige svar pr. spørgsmål', 64, 460);
  const cell = Math.min(76, 900 / Math.max(1, ids.length));
  ids.forEach((_, index) => {
    const x = 144 + index * cell; ctx.fillStyle = '#a5aec3'; ctx.font = '600 14px Inter, sans-serif'; ctx.fillText(String(index + 1), x + 13, 505);
    for (let player = 0; player < 2; player++) { const bit = bits[player][index]; ctx.fillStyle = bit === '1' ? '#24c783' : bit === '0' ? '#f15376' : '#51586a'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, 520 + player * 54, 38, 38, 9) : ctx.rect(x, 520 + player * 54, 38, 38); ctx.fill(); }
  });
  ctx.fillStyle = '#f5f6fa'; ctx.font = '700 18px Inter, sans-serif'; ctx.fillText(String(a).slice(0, 16), 64, 544); ctx.fillText(String(b).slice(0, 16), 64, 598);
  ctx.fillStyle = '#a5aec3'; ctx.font = '600 18px Inter, sans-serif'; ctx.fillText('quizjagten.dk · Tak for spillet!', 64, 1015);
  const data = atob(canvas.toDataURL('image/png').split(',')[1]), blob = new Blob([Uint8Array.from(data, character => character.charCodeAt(0))], { type: 'image/png' });
  const file = new File([blob], `quizjagten-udfordring-${new Date().toISOString().slice(0, 10)}.png`, { type: 'image/png' });
  if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) { try { await navigator.share({ files: [file], title: 'Quizjagten udfordring' }); return 'shared'; } catch (error) { if (error?.name === 'AbortError') return 'cancelled'; } }
  const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return 'downloaded';
}
async function playChallenge(qs, ids, label, ghost = null) {
  const rnd = rngFrom(ids.join(','));
  const map = Object.fromEntries(qs.map(q => [q.id, q]));
  let bits = '', played = 0; const times = [];
  for (const id of ids) {
    const q = map[id];
    if (!q) { bits += '-'; times.push(null); continue; }
    const r = await ask(q, { rnd, head: topbar(`${label} · ${played + 1} af ${qs.length}`, `${count(bits)} ✓`, played / qs.length * 100), next: played === qs.length - 1 ? 'Se resultat' : 'Næste' });
    const ownBit = r.ok ? '1' : '0'; bits += ownBit; times.push(Math.round(r.ms));
    if (ghost) await challengeGhost(ghost.name, ownBit, ghost.bits[played] || '-', r.ms, ghost.times[played], played, ids.length);
    played++;
  }
  return { bits, times };
}
function compareView(ids, a, aBits, aTimes, b, bBits, bTimes, replyLink) {
  const qs = ids.map(id => ALL.find(q => q.id === id));
  const sa = count(aBits), sb = count(bBits);
  const title = sa === sb ? 'Uafgjort' : `${esc(sa > sb ? a : b)} vinder`;
  const mk = c => c === '1' ? '<span class="ok">✓</span>' : c === '0' ? '<span class="no">✗</span>' : '–';
  render(`<div class="screen">${topbar()}<h1 class="title">${title}</h1>
    <div class="versus"><div><div class="s">${sa}</div><div class="n">${esc(a)}</div></div><div class="vs">mod</div>
    <div><div class="s">${sb}</div><div class="n">${esc(b)}</div></div></div>
    <section class="challenge-replay" aria-label="Genafspilning af tovtrækket"><div class="challenge-replay-label" id="challenge-replay-label">Genafspiller spørgsmålene…</div><div class="challenge-replay-track"><i id="challenge-replay-rope"></i></div><button class="btn" id="challenge-replay-again">Genafspil tovtrækket</button></section>
    ${replyLink ? '<button class="btn primary" id="reply">Send resultatet tilbage</button>' : ''}
    <table class="cmp"><tr><th>Spørgsmål</th><th>${esc(a)}</th><th>${esc(b)}</th></tr>
    ${qs.map((q, i) => `<tr data-replay-row="${i}"><td>${q ? esc(q.spoergsmaal) : '(findes ikke længere)'}</td><td>${mk(aBits[i])}<small>${aTimes[i] == null ? '' : `${(aTimes[i] / 1000).toFixed(1)} s`}</small></td><td>${mk(bBits[i])}<small>${bTimes[i] == null ? '' : `${(bTimes[i] / 1000).toFixed(1)} s`}</small></td></tr>`).join('')}</table>
    <button class="btn primary" id="share-challenge-result">Del resultatbillede</button>
    <button class="btn" id="new">Lav din egen udfordring</button><button class="btn" data-home>Til forsiden</button></div>`);
  let replayToken = 0;
  const replay = async () => {
    const token = ++replayToken, rope = $('#challenge-replay-rope'), label = $('#challenge-replay-label'), rows = $$('[data-replay-row]');
    let pointsA = 0, pointsB = 0;
    for (let index = 0; index < ids.length; index++) {
      if (token !== replayToken) return;
      if (aBits[index] === '1') pointsA++;
      if (bBits[index] === '1') pointsB++;
      rows.forEach((row, rowIndex) => row.classList.toggle('is-replaying', rowIndex === index));
      rope.style.left = `${Math.max(10, Math.min(90, 50 + (pointsA - pointsB) * 4))}%`;
      label.textContent = `Spørgsmål ${index + 1} af ${ids.length} · ${pointsA}–${pointsB}`;
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    if (token === replayToken) { rows.forEach(row => row.classList.remove('is-replaying')); label.textContent = `Slutstilling · ${sa}–${sb}`; }
  };
  $('#challenge-replay-again').onclick = replay; replay();
  $('#share-challenge-result').onclick = async event => { const button = event.currentTarget; button.disabled = true; try { const result = await shareChallengeResult(ids, a, aBits, b, bBits); if (result === 'downloaded') toast('Billedet er hentet'); } catch (error) { toast(error.message); } finally { button.disabled = false; } };
  if (replyLink) $('#reply').onclick = () => shareText(`Jeg fik ${sb}/${ids.length} mod dine ${sa} i ${CFG.APP_NAVN}:\n${replyLink}`, 'Linket er kopieret');
  $('#new').onclick = udfordrSetup;
}
function receiveChallenge(p) {
  const ids = (p.get('duel') || '').split(',').filter(Boolean).slice(0, 30);
  const fra = (p.get('fra') || 'En ven').slice(0, 16), r = (p.get('r') || '').replace(/[^01-]/g, '');
  const friendTimes = challengeTimes(p.get('t'));
  if (p.has('mr')) {
    const me = (p.get('mod') || 'Modstander').slice(0, 16), mine = p.get('mr').replace(/[^01-]/g, '');
    return compareView(ids, fra, r, friendTimes, me, mine, challengeTimes(p.get('mt')), null);
  }
  const qs = ids.map(id => ALL.find(q => q.id === id)).filter(Boolean);
  if (!qs.length) { toast('Spørgsmålene i linket findes ikke'); return home(); }
  render(`<div class="screen">${topbar()}<div class="handoff"><p>Du er blevet udfordret af</p><h1>${esc(fra)}</h1>
    <p>${qs.length} spørgsmål – de samme som ${esc(fra)} fik.</p>
    <div class="field" style="text-align:left"><label for="nm">Dit navn</label><input type="text" id="nm" maxlength="16" value="${esc(store.get('navn', ''))}"></div>
    <button class="btn primary" id="go">Tag udfordringen</button></div></div>`);
  $('#go').onclick = async () => {
    const me = $('#nm').value.trim() || 'Modstander'; store.set('navn', me);
    const mine = await playChallenge(qs, ids, `Mod ${esc(fra)}`, { name: fra, bits: r, times: friendTimes });
    const reply = challengeLink({ duel: ids.join(','), fra, r, t: p.get('t') || '', mod: me, mr: mine.bits, mt: mine.times.join(',') });
    compareView(ids, fra, r, friendTimes, me, mine.bits, mine.times, reply);
  };
}

/* ---------- Quizmaster (én skærm, læses op) ---------- */
function quizmasterSetup() {
  const en = quizLanguage === 'en';
  const saved = store.get('qm-hold', en ? ['Team 1', 'Team 2'] : ['Hold 1', 'Hold 2']);
  render(`<div class="screen">${topbar()}<h1 class="title">Quizmaster</h1>
    <p class="lead">Du læser spørgsmålene op og giver point. Holdene skal ikke bruge telefon.</p>
    <div class="field"><span class="lbl">Hold</span><div id="teams">${saved.map((t, i) => teamInput(t, i)).join('')}</div>
    <div class="row"><button class="btn" id="add">Tilføj hold</button><button class="btn" id="rem">Fjern hold</button></div></div>
    ${setupFields({ defaultN: 15 })}<button class="btn primary" id="go">Start</button></div>`);
  $('.lead').textContent = en ? 'Read questions aloud and award points. Teams do not need phones.' : 'L\u00e6s sp\u00f8rgsm\u00e5lene op og giv point. Holdene beh\u00f8ver ikke telefoner.';
  bindSetup();
  const teams = () => $$('#teams input');
  $('#teams').previousElementSibling.textContent = en ? 'Teams' : 'Hold';
  $('#add').textContent = en ? 'Add team' : 'Tilf\u00f8j hold';
  $('#rem').textContent = en ? 'Remove team' : 'Fjern hold';
  teams().forEach((input, i) => input.setAttribute('aria-label', `${en ? 'Team' : 'Hold'} ${i + 1}`));
  $('#add').onclick = () => { if (teams().length < 8) $('#teams').insertAdjacentHTML('beforeend', teamInput(`${en ? 'Team' : 'Hold'} ${teams().length + 1}`, teams().length, en)); };
  $('#rem').onclick = () => { if (teams().length > 1) teams().at(-1).remove(); };
  $('#go').onclick = () => {
    const names = teams().map((t, i) => t.value.trim() || `${en ? 'Team' : 'Hold'} ${i + 1}`);
    store.set('qm-hold', names);
    const qs = pickSet({ ...readSetup(), alle: true });
    if (!qs.length) return toast('Ingen spørgsmål passer – vælg flere emner');
    rememberQuestions(qs);
    quizmasterPlay(names, qs);
  };
}
const teamInput = (v, i, english = false) => `<input type="text" maxlength="20" value="${esc(v)}" aria-label="${english ? 'Team' : 'Hold'} ${i + 1}" style="margin-bottom:8px">`;

async function quizmasterPlay(names, qs) {
  return window.QJQuizmaster.play({
    names, questions: qs, points: POINT, optionsFor, categoryName,
    logAnswer: (question, correct) => logAnswer(question.id, correct),
    topbar, dots, render, keepAwake, releaseWake, reportHtml, bindReport,
    language: quizLanguage, onAgain: quizmasterSetup, onHome: goHome, toast
  });
}

/* ---------- Live (Kahoot-stil) med Supabase Realtime ---------- */
function liveMissing() {
  render(`<div class="screen">${topbar()}<h1 class="title">Live-spil er ikke sat op</h1>
    <p class="lead">Indsæt SUPABASE_URL og SUPABASE_ANON_KEY i config.js for at bruge live-spil.</p>
    <button class="btn" data-home>Til forsiden</button></div>`);
}
async function sbClient() {
  if (window.QJLocalTransport?.enabled) return window.QJLocalTransport.createClient();
  await loadScript(SUPABASE_JS);
  return window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
}
const genCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
const ranking = players => Object.entries(players).map(([id, p]) => ({ id, name: p.name, score: p.score })).sort((a, b) => b.score - a.score);

function clearHostResumeUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('vaert');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
}

function liveHostResumePrompt(code) {
  const saved = window.QJHostState?.read(code);
  if (!saved) { clearHostResumeUrl(); return liveHostSetup(); }
  const en = quizLanguage === 'en';
  const phase = saved.state.phase === 'lobby' ? (en ? 'Lobby' : 'Lobby')
    : saved.state.phase === 'intro' ? (en ? 'Question intro' : 'Spørgsmålsintro')
    : saved.state.phase === 'q' ? (en ? `Question ${saved.state.qi + 1} of ${saved.state.total}` : `Spørgsmål ${saved.state.qi + 1} af ${saved.state.total}`)
      : saved.state.phase === 'reveal' ? (en ? 'Standings' : 'Pointtavle') : (en ? 'Game finished' : 'Spillet er afsluttet');
  render(`<div class="screen">${topbar()}<h1 class="title">${en ? 'Resume live game?' : 'Fortsæt live-spillet?'}</h1>
    <p class="lead">${en ? `Room ${esc(code)} · ${esc(phase)}` : `Rum ${esc(code)} · ${esc(phase)}`}</p>
    <button class="btn primary" id="resume-host">${en ? 'Continue game' : 'Fortsæt spillet'}</button>
    <button class="btn" id="cancel-resume">${en ? 'Back to home' : 'Til forsiden'}</button></div>`);
  $('#resume-host').onclick = () => liveHost(saved.setup, saved).catch(e => { toast(e.message); goHome(); });
  $('#cancel-resume').onclick = () => { clearHostResumeUrl(); goHome(); };
}

async function shareEveningResult(evening, language = 'da') {
  const en = language === 'en', canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#0b0d14'); bg.addColorStop(.55, '#191735'); bg.addColorStop(1, '#11131b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f2c94c'; ctx.font = '900 34px Syne, sans-serif'; ctx.fillText('QUIZJAGTEN', 72, 88);
  ctx.fillStyle = '#a5aec3'; ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText(new Intl.DateTimeFormat(en ? 'en-GB' : 'da-DK', { dateStyle: 'long' }).format(new Date()), 72, 130);
  ctx.fillStyle = '#f5f6fa'; ctx.font = '900 58px Syne, sans-serif'; ctx.fillText(en ? 'Game night' : 'Spilleaften', 72, 220);
  ctx.fillStyle = '#a5aec3'; ctx.font = '600 23px Inter, sans-serif'; ctx.fillText(`${evening.gamesPlayed || 0} ${en ? 'games played' : 'spil gennemført'}`, 74, 264);

  const totals = Object.values(evening.totals || {}).sort((a, b) => b.points - a.points).slice(0, 3);
  const podiumColors = ['#f2c94c', '#aab3ca', '#d58d67'];
  ctx.fillStyle = '#f5f6fa'; ctx.font = '800 25px Inter, sans-serif'; ctx.fillText(en ? 'FINAL PODIUM' : 'SLUTSTILLING', 72, 330);
  totals.forEach((player, index) => {
    const x = 72 + index * 322, y = 365, width = 296, height = 190;
    ctx.fillStyle = '#1a1d29'; ctx.strokeStyle = '#343849'; ctx.lineWidth = 2;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, width, height, 20); else ctx.rect(x, y, width, height); ctx.fill(); ctx.stroke();
    ctx.fillStyle = podiumColors[index]; ctx.font = '900 42px Syne, sans-serif'; ctx.fillText(`${index + 1}.`, x + 22, y + 58);
    ctx.fillStyle = '#f5f6fa'; ctx.font = '800 25px Inter, sans-serif';
    const name = String(player.name || (en ? 'Player' : 'Spiller'));
    ctx.fillText(name.length > 17 ? `${name.slice(0, 16)}…` : name, x + 22, y + 112);
    ctx.fillStyle = podiumColors[index]; ctx.font = '900 34px Syne, sans-serif'; ctx.fillText(String(Number(player.points) || 0), x + 22, y + 160);
    ctx.fillStyle = '#a5aec3'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillText(en ? 'POINTS' : 'POINT', x + 92, y + 158);
  });

  const exact = Object.values(evening.exactYears || {}).sort((a, b) => b.count - a.count)[0];
  const fastest = evening.fastest, streak = evening.longestStreak, miss = evening.closestMiss;
  const highlights = [
    [en ? 'FASTEST ANSWER' : 'HURTIGSTE SVAR', fastest ? `${fastest.name} · ${(fastest.ms / 1000).toFixed(2)} s` : '–'],
    [en ? 'LONGEST STREAK' : 'LÆNGSTE STIME', streak ? `${streak.name} · ${streak.count}` : '–'],
    [en ? 'EXACT YEARS' : 'PRÆCISE ÅRSTAL', exact ? `${exact.name} · ${exact.count}` : '–'],
    [en ? 'CLOSEST MISS' : 'TÆTTEST PÅ', miss ? `${miss.name} · ${miss.error} ${en ? 'years' : 'år'}` : '–'],
  ];
  ctx.fillStyle = '#f5f6fa'; ctx.font = '800 25px Inter, sans-serif'; ctx.fillText(en ? 'TONIGHT’S HIGHLIGHTS' : 'AFTENENS HØJDEPUNKTER', 72, 630);
  highlights.forEach(([label, value], index) => {
    const x = 72 + (index % 2) * 480, y = 670 + Math.floor(index / 2) * 150;
    ctx.fillStyle = '#1a1d29'; ctx.strokeStyle = '#343849'; ctx.lineWidth = 2;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, 448, 126, 18); else ctx.rect(x, y, 448, 126); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2c94c'; ctx.font = '800 17px Inter, sans-serif'; ctx.fillText(label, x + 22, y + 38);
    ctx.fillStyle = '#f5f6fa'; ctx.font = '700 23px Inter, sans-serif';
    const safeValue = String(value).length > 28 ? `${String(value).slice(0, 27)}…` : String(value);
    ctx.fillText(safeValue, x + 22, y + 82);
  });
  ctx.fillStyle = '#727b91'; ctx.font = '600 18px Inter, sans-serif'; ctx.fillText(en ? 'Thanks for playing!' : 'Tak for spillet!', 72, 1250);
  ctx.fillStyle = '#f2c94c'; ctx.fillText('quizjagten.dk', 72, 1290);
  const data = atob(canvas.toDataURL('image/png').split(',')[1]);
  const bytes = Uint8Array.from(data, character => character.charCodeAt(0));
  const blob = new Blob([bytes], { type: 'image/png' });
  const file = new File([blob], `quizjagten-${new Date().toISOString().slice(0, 10)}.png`, { type: 'image/png' });
  if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try { await navigator.share({ files: [file], title: en ? 'Quizjagten game night' : 'Quizjagten spilleaften' }); return 'shared'; }
    catch (error) { if (error?.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
async function loadCustomQuizForHost(code, secret) {
  const sb = await sbClient();
  const { data, error } = await sb.rpc('qj_get_custom_quiz_for_host', { p_code: code, p_edit_secret: secret });
  if (error) throw error;
  const quiz = Array.isArray(data) ? data[0] : data;
  if (!quiz?.questions?.length) throw new Error(quizLanguage === 'en' ? 'Quiz code not found or expired.' : 'Quizkoden findes ikke eller er udl\u00f8bet.');
  return quiz;
}
function customQuizQuestions(quiz) {
  return quiz.questions.map((item, index) => {
    let question, correct, wrong;
    if (item.type === 'year') {
      question = `${quizLanguage === 'en' ? 'In which year did this happen?' : 'I hvilket \u00e5r skete dette?'} ${item.event}`;
      correct = String(item.year);
      const year = Number(item.year);
      wrong = [-1, 1, -3, 3, -10, 10].map(offset => String(year + offset)).filter(value => Number(value) > 0 && value !== correct).slice(0, 3);
    } else {
      question = item.question;
      correct = item.options[Number(item.correctIndex)];
      wrong = item.options.filter((_, optionIndex) => optionIndex !== Number(item.correctIndex));
    }
    return { id: `user-${quiz.code}-${index + 1}`, kategori: 'brugerquiz', niveau: 1, spoergsmaal: question, korrekt: correct, forkertes: wrong, forklaring: item.explanation || '' };
  });
}
async function submitCustomQuizReport(code, reason, language = quizLanguage) {
  const comment = prompt(language === 'en' ? 'Optional: briefly describe the problem (max 500 characters).' : 'Beskriv kort problemet (valgfrit, h\u00f8jst 500 tegn).', '') || '';
  if (comment.length > 500) throw new Error(language === 'en' ? 'The comment is too long.' : 'Kommentaren er for lang.');
  const sb = await sbClient();
  const { error } = await sb.rpc('qj_report_custom_quiz', { p_code: code, p_reason: reason, p_comment: comment, p_device_id: window.QJCustomQuizPlay.deviceId() });
  if (error) throw error;
}
function createLiveGameId() { return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function liveHostSetup(pairCode = null, selectedGameType = 'quiz') {
  if (!LIVE_OK) return liveMissing();
  const recentHost = window.QJHostState?.recent()?.[0];
  render(`<div class="screen">${topbar()}<h1 class="title">Live på storskærm</h1>
    <p class="lead">Vis denne skærm på TV eller computer. Deltagerne svarer på deres egen telefon – hurtige svar giver flest point.</p>
    ${pairCode?`<p class="resume-host-card">Forbundet med TV-kode <strong>${esc(pairCode)}</strong>. Start spillet for at vise det på TV’et.</p>`:''}
    <details class="field custom-quiz-options" id="custom-quiz-details"><summary>${quizLanguage==='en'?'Use a quiz from Quiz Builder (optional)':'Brug en quiz fra Quizbyggeren (valgfrit)'}</summary><p class="hint">${quizLanguage==='en'?'Leave this closed for the standard quiz or Timeline.':'Lad feltet være lukket til standardquiz eller Tidslinjen.'}</p>
    <div class="field"><label class="lbl" for="custom-quiz-code">${USER_QUIZ_CODE_LABEL[quizLanguage === 'en' ? 1 : 0]}</label><input id="custom-quiz-code" class="code" type="text" maxlength="8" placeholder="A1B2C3D4" autocomplete="off"><small class="hint">${quizLanguage==='en'?'Enter the 8-character code and private owner key, or scan the private QR.':'Skriv den 8-tegns quizkode og private ejernøgle, eller scan quizzerens private QR-kode.'}</small><button class="btn scan-quiz-qr-button" id="scan-custom-quiz" type="button">${quizLanguage==='en'?'Scan private quiz QR':'Scan privat quiz-QR-kode'}</button></div>
    <div class="field"><label class="lbl" for="custom-quiz-secret">${quizLanguage==='en'?'Private owner key':'Privat ejernøgle'}</label><input id="custom-quiz-secret" class="code" type="password" maxlength="64" autocomplete="off"><small class="hint">${quizLanguage==='en'?'The key is the value after “secret=” in your private edit link.':'Nøglen står efter “secret=” i dit private redigeringslink.'}</small></div>
    <dialog class="qr-scan-dialog" id="custom-quiz-qr-dialog" aria-labelledby="custom-quiz-qr-title"><div class="qr-scan-dialog-content"><button class="btn qr-dialog-close" type="button" id="close-custom-quiz-scan" aria-label="${quizLanguage==='en'?'Close scanner':'Luk scanner'}">×</button><h2 id="custom-quiz-qr-title">${quizLanguage==='en'?'Scan private quiz QR':'Scan privat quiz-QR-kode'}</h2><p class="hint">${quizLanguage==='en'?'Scan the private edit QR from your quiz builder. It contains the owner key; keep it private.':'Scan den private QR fra quizbyggeren. Den indeholder ejernøglen, så del den ikke.'}</p><video id="custom-quiz-qr-video" class="qr-video" playsinline muted hidden></video><p id="custom-quiz-qr-status" class="hint" role="status">${quizLanguage==='en'?'Open the camera or choose a saved QR image.':'Åbn kameraet, eller vælg et gemt QR-billede.'}</p><div class="qr-actions"><button class="btn primary" type="button" id="start-custom-quiz-camera">${quizLanguage==='en'?'Open camera':'Åbn kamera'}</button><button class="btn" type="button" id="choose-custom-quiz-qr">${quizLanguage==='en'?'Choose QR image':'Vælg QR-billede'}</button><input id="custom-quiz-qr-image" type="file" accept="image/*" hidden></div></div></dialog>
    </details>
    <div class="field"><label class="lbl" for="live-game-type">Spiltype</label><select id="live-game-type"><option value="quiz" ${selectedGameType === 'quiz' ? 'selected' : ''}>Quiz</option><option value="timeline" ${selectedGameType === 'timeline' ? 'selected' : ''}>Tidslinjen</option></select><p class="hint" id="timeline-readiness"></p></div>
    <div class="field timeline-rounds-field" id="timeline-rounds-field" hidden><label class="lbl" for="timeline-rounds">${quizLanguage === 'en' ? 'Rounds' : 'Runder'}</label><small class="hint">${quizLanguage === 'en' ? 'No answer timer. The round advances when everyone has answered, or the host can reveal it.' : 'Ingen svartid. Runden går videre, når alle har svaret, eller værten afslører den.'}</small><select id="timeline-rounds"><option value="5">5 ${quizLanguage === 'en' ? 'rounds' : 'runder'}</option><option value="10" selected>10 ${quizLanguage === 'en' ? 'rounds' : 'runder'}</option><option value="15">15 ${quizLanguage === 'en' ? 'rounds' : 'runder'}</option></select></div>
    <section class="field game-night-setup" aria-labelledby="game-night-title">
      <label class="auto-next"><input id="game-night-enabled" type="checkbox"><span><strong id="game-night-title">${quizLanguage === 'en' ? 'Plan a game night' : 'Planlæg en spilleaften'}</strong><small class="hint">${quizLanguage === 'en' ? 'Choose a duration and let Quizjagten suggest the next game in the same room.' : 'Vælg en varighed, og lad Quizjagten foreslå næste spil i samme rum.'}</small></span></label>
      <div id="game-night-options" class="game-night-options" hidden>
        <label class="lbl" for="game-night-duration">${quizLanguage === 'en' ? 'Duration' : 'Varighed'}</label><select id="game-night-duration"><option value="20">${quizLanguage === 'en' ? '20 minutes' : '20 minutter'}</option><option value="45">${quizLanguage === 'en' ? '45 minutes' : '45 minutter'}</option><option value="90">${quizLanguage === 'en' ? '90 minutes' : '90 minutter'}</option></select>
        <span class="lbl">${quizLanguage === 'en' ? 'Mix these games' : 'Bland disse spil'}</span>
        <label class="auto-next"><input id="game-night-quiz" type="checkbox" checked><span><strong>Quiz</strong></span></label>
        <label class="auto-next"><input id="game-night-timeline" type="checkbox" checked><span><strong>${quizLanguage === 'en' ? 'Timeline' : 'Tidslinjen'}</strong><small class="hint" id="game-night-timeline-hint"></small></span></label>
      </div>
    </section>
    ${setupFields({ defaultN: 15 })}
    <div class="field"><label class="lbl" for="board-frequency">${quizLanguage==='en'?'Show standings after':'Vis stilling efter'}</label><small class="hint">${quizLanguage==='en'?'Choose how often the live scoreboard appears between questions.':'Vælg hvor ofte pointtavlen vises efter spørgsmål.'}</small><select id="board-frequency"><option value="1">${quizLanguage==='en'?'Every question':'Hvert spørgsmål'}</option><option value="2">${quizLanguage==='en'?'Every 2 questions':'Hvert 2. spørgsmål'}</option><option value="3">${quizLanguage==='en'?'Every 3 questions':'Hvert 3. spørgsmål'}</option></select></div>
    <div class="field"><span class="lbl">Sekunder pr. spørgsmål</span><small class="hint">Hvor lang tid deltagerne har til hvert svar.</small>${seg('sek', [['10', '10'], ['20', '20'], ['30', '30']], String(CFG.LIVE_SEKUNDER))}</div>
    <label class="auto-next"><input id="phone-question-text" type="checkbox" checked><span><strong>${quizLanguage==='en'?'Show question text on phones':'Vis spørgsmålstekst på telefoner'}</strong><small class="hint">${quizLanguage==='en'?'Turn this off to show answer shapes only.':'Slå fra for kun at vise svarenes figurer.'}</small></span></label>
    <label class="auto-next"><input id="auto-next" type="checkbox" checked><span><strong>Gå automatisk videre</strong><small class="hint">Vis først svar og stilling. Gå videre efter 7 sekunder, når alle har svaret eller tiden er gået.</small></span></label>
    ${recentHost ? `<div class="resume-host-card"><p>${quizLanguage === 'en' ? `A saved game (${esc(recentHost.code)}) is available.` : `Et gemt spil (${esc(recentHost.code)}) kan fortsættes.`}</p><button class="btn" id="resume-recent-host">${quizLanguage === 'en' ? 'Continue saved game' : 'Fortsæt gemt spil'}</button></div>` : ''}
    <button class="btn primary" id="go">Opret rum</button></div>`);
  if (recentHost) $('#resume-recent-host').onclick = () => liveHost(recentHost.setup, recentHost).catch(e => { toast(e.message); goHome(); });
  bindSetup();
  const updateGameType = () => {
    const timelineMode = $('#live-game-type').value === 'timeline';
    const { anchors, deck } = drawTimelineGame(Number($('#timeline-rounds').value) || 10);
    const anchorsReady = anchors.length >= 3;
    const requiredCards = Number($('#timeline-rounds').value) || 10;
    const deckReady = deck.length >= requiredCards;
    const liveCount = TIMELINE.filter(card => card.status === 'live').length;
    $('#timeline-readiness').textContent = timelineMode
      ? anchorsReady && deckReady
        ? (quizLanguage === 'en' ? `${liveCount} cards ready.${liveCount < 15 ? ' Few cards — some games may feel similar.' : ''}` : `${liveCount} kort klar.${liveCount < 15 ? ' Få kort – nogle spil kan ligne hinanden.' : ''}`)
        : (quizLanguage === 'en' ? `You can create a room and test the TV/QR connection, but this game needs 3 start cards and ${requiredCards} game cards. ${liveCount} cards are ready.${liveCount < 15 ? ' Few cards — some games may feel similar.' : ''}` : `Du kan oprette et rum og teste tv/QR-forbindelsen, men spillet kræver 3 startkort og ${requiredCards} spillekort. ${liveCount} kort klar.${liveCount < 15 ? ' Få kort – nogle spil kan ligne hinanden.' : ''}`)
      : '';
    const timelineChoice = $('#game-night-timeline');
    const timelineHint = $('#game-night-timeline-hint');
    timelineChoice.disabled = !anchorsReady || !deckReady;
    if (timelineChoice.disabled) timelineChoice.checked = false;
    else if ($('#game-night-enabled').checked && !$('#game-night-quiz').checked) timelineChoice.checked = true;
    timelineHint.textContent = timelineChoice.disabled
      ? (quizLanguage === 'en' ? 'Unavailable until enough start and game cards are published.' : 'Ikke tilgængelig, før der er udgivet nok start- og spillekort.')
      : (quizLanguage === 'en' ? 'Alternates with Quiz.' : 'Skifter på tur med Quiz.');
    $('#go').disabled = false;
    $('#n').closest('.field')?.toggleAttribute('hidden', timelineMode);
    $('#board-frequency').closest('.field')?.toggleAttribute('hidden', timelineMode);
    $('#sek').closest('.field')?.toggleAttribute('hidden', timelineMode);
    $('#phone-question-text').closest('.auto-next')?.toggleAttribute('hidden', timelineMode);
    $('#auto-next').closest('.auto-next')?.toggleAttribute('hidden', timelineMode);
    $('#timeline-rounds-field').hidden = !timelineMode;
  };
  $('#game-night-enabled').onchange = () => { $('#game-night-options').hidden = !$('#game-night-enabled').checked; };
  $('#live-game-type').onchange = updateGameType;
  updateGameType();
  const customQuizDetails = $('#custom-quiz-details');
  const syncCustomQuizFields = () => { $('#custom-quiz-code').disabled = !customQuizDetails.open; $('#custom-quiz-secret').disabled = !customQuizDetails.open; };
  customQuizDetails.addEventListener('toggle', syncCustomQuizFields);
  syncCustomQuizFields();
  const customSecretField = $('#custom-quiz-secret').closest('.field');
  customSecretField.hidden = !$('#custom-quiz-code').value.trim();
  $('#custom-quiz-code').addEventListener('input', () => { customSecretField.hidden = !$('#custom-quiz-code').value.trim(); });
  bindCustomQuizQrScanner();
  $('#board-frequency').value=String(store.get('quizjagten-board-frequency',1));
  $('#go').onclick = async () => {
    const s = readSetup(); s.sek = +segVal('sek'); s.autoNext = $('#auto-next').checked; s.phoneQuestionText=$('#phone-question-text').checked; s.boardFrequency=Number($('#board-frequency').value)||1;store.set('quizjagten-board-frequency',s.boardFrequency);
    const customCode = $('#custom-quiz-code').disabled ? '' : $('#custom-quiz-code').value.trim().toUpperCase();
    if (customCode && $('#game-night-enabled').checked) return toast(quizLanguage === 'en' ? 'The game-night planner works with the standard quiz and timeline.' : 'Spilleaftenplanlæggeren bruger standardquizzen og Tidslinjen.');
    if (customCode) {
      if (!/^[A-F0-9]{8}$/.test(customCode)) return toast(quizLanguage === 'en' ? 'This field is only for an 8-character Quiz Builder code (A-F and 0-9). Leave it blank for the standard quiz or Timeline; scan a room QR from the home page to join.' : 'Feltet er kun til en 8-tegns kode fra Quizbyggeren (A-F og 0-9). Lad det være tomt til standardquiz eller Tidslinjen; scan en rum-QR fra startsiden for at deltage.');
      const editSecret = $('#custom-quiz-secret').value.trim();
      if (!editSecret) return toast(quizLanguage === 'en' ? 'Enter the private owner key from the quiz edit link.' : 'Indtast den private ejernøgle fra quizzerens redigeringslink.');
      try {
        const customQuiz = await loadCustomQuizForHost(customCode, editSecret);
        s.qs = customQuizQuestions(customQuiz);
        s.customQuizCode = customQuiz.code;
        s.customQuizTitle = customQuiz.title;
        s.gameType = 'quiz';
        s.gameId = createLiveGameId();
        liveHost(s, null, pairCode).catch(e => { toast(e.message); goHome(); });
      } catch (error) { toast(error.message || (quizLanguage === 'en' ? 'Could not load the quiz.' : 'Quizzen kunne ikke hentes.')); }
      return;
    }
    s.gameType = $('#live-game-type').value;
    if ($('#game-night-enabled').checked) {
      const selectedGames = [];
      if ($('#game-night-quiz').checked) selectedGames.push('quiz');
      if ($('#game-night-timeline').checked && !$('#game-night-timeline').disabled) selectedGames.push('timeline');
      if (!selectedGames.length) return toast(quizLanguage === 'en' ? 'Choose at least one game for the plan.' : 'Vælg mindst ét spil til planen.');
      if (!selectedGames.includes(s.gameType)) s.gameType = selectedGames[0];
      try { s.gameNight = window.QJGameNightPlan.create($('#game-night-duration').value, selectedGames); }
      catch (error) { return toast(error.message); }
    } else delete s.gameNight;
    if (s.gameType === 'timeline') {
      s.timelineRounds = Number($('#timeline-rounds').value) || 10;
      const { anchors, deck } = drawTimelineGame(s.timelineRounds);
      s.timelineNotReady = anchors.length < 3 || deck.length < s.timelineRounds;
      s.timelineAnchors = anchors;
      s.timelineDeck = deck;
      s.qs = [];
      s.gameId = createLiveGameId();
      liveHost(s, null, pairCode).catch(e => { toast(e.message); goHome(); });
      return;
    }
    s.qs = pickSet(s);
    if (!s.qs.length) return toast('Ingen spørgsmål passer – vælg flere emner');
    rememberQuestions(s.qs);
    s.gameId = createLiveGameId();
    liveHost(s, null, pairCode).catch(e => { toast(e.message); goHome(); });
  };
}

async function liveHost(s, recovery = null, requestedCode = null) {
  render(`<div class="screen"><p class="loading">Opretter rum …</p></div>`);
  const sb = await sbClient();
  const code = recovery?.code || (requestedCode?String(requestedCode).toUpperCase().replace(/[^A-Z]/g,'').slice(0,4):'') || genCode();
  const url = new URL(location.href); url.searchParams.delete('rum'); url.searchParams.delete('styr'); url.searchParams.set('vaert', code);
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  const ch = sb.channel('quiz-' + code, { config: { broadcast: { self: false }, presence: { key: 'host' } } });
  liveDisplayBroadcast=message=>ch.send({type:'broadcast',event:'display',payload:message});
  const players = recovery?.players && typeof recovery.players === 'object' ? recovery.players : {}; // id -> {name, score, online}
  Object.values(players).forEach(player => { player.online = false; });
  const removedPlayers = new Set(Array.isArray(recovery?.removedPlayers) ? recovery.removedPlayers : []);
  const rejectedPlayers = new Set();
  const debugEnabled = new URLSearchParams(location.search).get('debug') === '1';
  const testBotTimers = new Map();
  let st = recovery?.state || { phase: 'lobby' }; // authoritative host state
  if (st.phase === 'lobby' && s.gameType === 'timeline' && s.timelineNotReady) {
    const { anchors, deck } = drawTimelineGame(s.timelineRounds || 10);
    s.timelineAnchors = anchors;
    s.timelineDeck = deck;
    s.timelineNotReady = anchors.length < 3 || deck.length < (s.timelineRounds || 10);
  }
  let answers = recovery?.answers && typeof recovery.answers === 'object' ? recovery.answers : {};
  let qStart = Number.isFinite(recovery?.startsAt) ? recovery.startsAt : Number.isFinite(recovery?.qStart) ? recovery.qStart : 0;
  let tick = null, autoTimer = null, introTimer = null, podiumTimer = null, presenceTimer = null, cur = Number.isInteger(st.qi) ? s.qs[st.qi] || null : null;
  let streaks = recovery?.streaks && typeof recovery.streaks === 'object' ? recovery.streaks : {};
  let boardView = recovery?.boardView || store.get('quizjagten-board-view', 'split'), controlsTimer = null;
  if (!['question', 'split', 'graphic'].includes(boardView)) boardView = 'split';
  const boardConcepts = ['bubbles', 'rockets', 'tug', 'cores', 'mountain'];
  const boardLabels = ['Bobler', 'Rumkapløb', 'Tovtrækning', 'Energikerner', 'Bjergetape'];
  let boardMuted = recovery?.boardMuted ?? (localStorage.getItem('quizjagten-board-muted') !== 'false');
  keepAwake();
  const liveHostToolbar = () => `<div class="live-host-toolbar host-control" aria-label="Værtskontroller">
    <label>Visning <select id="live-view-select"><option value="question">Spørgsmål</option><option value="split">Delt</option><option value="graphic">Grafik</option></select></label>
    <label>${quizLanguage === 'en' ? 'Graphic style' : 'Grafiktype'} <select id="live-concept-select">${boardConcepts.map((key,i)=>`<option value="${key}">${boardLabels[i]}</option>`).join('')}</select></label>
    <label>${quizLanguage==='en'?'Standings':'Stilling'} <select id="live-board-frequency"><option value="1">${quizLanguage==='en'?'Every question':'Hvert spørgsmål'}</option><option value="2">${quizLanguage==='en'?'Every 2 questions':'Hvert 2. spørgsmål'}</option><option value="3">${quizLanguage==='en'?'Every 3 questions':'Hvert 3. spørgsmål'}</option></select></label>
    <button class="btn" type="button" id="live-pause-toggle">${st.paused?(quizLanguage==='en'?'Resume (P)':'Fortsæt (P)'):(quizLanguage==='en'?'Pause (P)':'Pause (P)')}</button><button class="btn" type="button" id="live-fullscreen">${quizLanguage==='en'?'Fullscreen (F)':'Fuld skærm (F)'}</button><button class="btn" type="button" id="live-sound-toggle"></button><span class="live-shortcuts">G: visning · V: grafik · 1–5: vælg · M: lyd · P: pause · F: fuld skærm · mellemrum: fortsæt</span>
  </div>`;
  let showRevealBoard=true;
  const setBoardView = mode => {
    if (!['question','split','graphic'].includes(mode)) return;
    boardView=mode; store.set('quizjagten-board-view',mode);
    saveHostState();
    const layout=$('.live-question-layout'); if(layout)layout.dataset.view=layout.classList.contains('live-reveal-layout')&&!showRevealBoard?'question':mode;
    const progress=$('.live-question-progress'); if(progress){progress.hidden=mode==='graphic';progress.dataset.view=mode;}
    const select=$('#live-view-select'); if(select)select.value=mode;
    sendScoreboardMessage({type:'quizjagten-view-mode',mode});
  };
  const setBoardConcept = index => {
    if (!Number.isInteger(index) || !boardConcepts[index]) return;
    const select=$('#live-concept-select'); if(select)select.value=boardConcepts[index];
    sendScoreboardMessage({type:'quizjagten-set-concept',index});
  };
  const toggleBoardSound = () => {
    boardMuted=!boardMuted;
    saveHostState();
    const button=$('#live-sound-toggle'); if(button)button.textContent=`Lyd: ${boardMuted?'fra':'til'}`;
    sendScoreboardMessage({type:'quizjagten-toggle-sound'});
  };
  const bindLiveToolbar = () => {
    const view=$('#live-view-select'),concept=$('#live-concept-select'),sound=$('#live-sound-toggle'),frequency=$('#live-board-frequency');
    if(view){view.value=boardView;view.onchange=()=>setBoardView(view.value);}
    const current=localStorage.getItem('quizjagten-board-concept')||'bubbles';
    if(concept){concept.value=boardConcepts.includes(current)?current:'bubbles';concept.onchange=()=>setBoardConcept(boardConcepts.indexOf(concept.value));}
    if(sound){sound.textContent=`Lyd: ${boardMuted?'fra':'til'}`;sound.onclick=toggleBoardSound;}
    if(frequency){frequency.value=String(s.boardFrequency||1);frequency.onchange=()=>{s.boardFrequency=Number(frequency.value)||1;store.set('quizjagten-board-frequency',s.boardFrequency);saveHostState();};}
    $('#live-pause-toggle').onclick=togglePause;
    $('#live-pause-toggle').disabled=st.phase!=='q';
    $('#live-fullscreen').onclick=toggleHostFullscreen;
    showControls();
  };
  const showControls=()=>{document.body.classList.remove('live-controls-hidden');clearTimeout(controlsTimer);controlsTimer=setTimeout(()=>document.body.classList.add('live-controls-hidden'),3000);};
  async function toggleHostFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast(quizLanguage==='en'?'Fullscreen is not supported in this browser':'Fuld skærm understøttes ikke i denne browser');}}
  function togglePause(){if(st.phase!=='q')return;if(!st.paused){st.remaining=Math.max(0,st.deadline-Date.now());st.paused=true;st.pausedAt=Date.now();clearInterval(tick);}else{const now=Date.now();st.deadline=now+Math.max(0,Number(st.remaining)||0);qStart+=now-(st.pausedAt||now);st.paused=false;delete st.pausedAt;delete st.remaining;clearInterval(tick);const upd=()=>{if(st.paused)return;const left=Math.ceil((st.deadline-Date.now())/1000);if($('#t'))$('#t').textContent=Math.max(0,left);if(left<=0)reveal('timeout');};upd();tick=setInterval(upd,250);}saveHostState();send(stripPrivate(publicState()));if($('#live-pause-toggle')){$('#live-pause-toggle').textContent=st.paused?(quizLanguage==='en'?'Resume (P)':'Fortsæt (P)'):'Pause (P)';$('#live-pause-toggle').disabled=st.phase!=='q';}updateCount();}
  const onHostKey=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName||'')||e.target?.isContentEditable||!['q','reveal','timeline-question','timeline-reveal'].includes(st.phase))return;
    const k=e.key.toLowerCase();
    if(e.code==='Space'){e.preventDefault();if(st.phase==='q'&&!st.paused)$('#now')?.click();else if(st.phase==='reveal')$('#next')?.click();else if(st.phase==='timeline-question')revealTimeline();else if(st.phase==='timeline-reveal')$('#timeline-next')?.click();else if(st.phase==='timeline-rules')$('#timeline-rules-start')?.click();}
    else if(k==='g'){e.preventDefault();setBoardView(({question:'split',split:'graphic',graphic:'question'})[boardView]||'split');}
    else if(k==='v'){const current=localStorage.getItem('quizjagten-board-concept')||'bubbles';setBoardConcept((boardConcepts.indexOf(current)+1)%boardConcepts.length);}
    else if(k==='m')toggleBoardSound();
    else if(k==='p'&&st.phase==='q')togglePause();
    else if(k==='f')toggleHostFullscreen();
    else if(/^[1-5]$/.test(k))setBoardConcept(Number(k)-1);
    else return;
    showControls();
  };
  document.addEventListener('keydown',onHostKey); document.addEventListener('mousemove',showControls); showControls();
  cleanup = () => { clearInterval(tick); clearInterval(presenceTimer); clearTimeout(autoTimer); clearTimeout(introTimer); clearTimeout(podiumTimer); clearTimeout(controlsTimer); testBotTimers.forEach(timer => { clearInterval(timer.heartbeat); clearTimeout(timer.answer); }); testBotTimers.clear(); document.removeEventListener('keydown',onHostKey); document.removeEventListener('mousemove',showControls); document.body.classList.remove('live-controls-hidden'); if(liveDisplayBroadcast)liveDisplayBroadcast=null; sb.removeChannel(ch); };

  const send = payload => {ch.send({ type: 'broadcast', event: 'state', payload });broadcastDisplayState(payload);};
  const publicState = () => { const state = st.phase === 'q' ? { ...st, remaining: st.paused?Math.max(0,st.remaining||0):Math.max(0, st.deadline - Date.now()) } : st.phase === 'timeline-question' ? timelinePublic() : st; return s.customQuizCode ? { ...state, customQuizCode: s.customQuizCode, customQuizTitle: s.customQuizTitle } : state; };
  const timelineLabel = card => quizLanguage === 'en' ? (card.event_en || card.event) : card.event;
  function eveningData() {
    if (!s.evening || typeof s.evening !== 'object') s.evening = { gamesPlayed: 0, totals: {}, players: {}, fastest: null, longestStreak: null, exactYears: {}, closestMiss: null, completedGameIds: [] };
    return s.evening;
  }
  function recordFastest(answersForRound, mode, roundLabel) {
    const evening = eveningData();
    for (const [id, answer] of Object.entries(answersForRound || {})) {
      if (!Number.isFinite(answer.ms)) continue;
      if (!evening.fastest || answer.ms < evening.fastest.ms) evening.fastest = { id, name: players[id]?.name || 'Gæst', ms: answer.ms, mode, round: roundLabel };
    }
  }
  function recordQuizHighlights() {
    const evening = eveningData();
    recordFastest(answers, 'quiz', st.qi + 1);
    for (const [id, player] of Object.entries(players)) {
      evening.players[id] = { ...(evening.players[id] || {}), name: player.name || 'Gæst' };
      const count = streaks[id] || 0, prior = evening.longestStreak?.count || 0;
      if (count > prior) evening.longestStreak = { id, name: player.name || 'Gæst', count };
    }
  }
  function recordTimelineHighlights(roundAnswers, card) {
    const evening = eveningData();
    recordFastest(roundAnswers, 'timeline', st.round);
    for (const [id, answer] of Object.entries(roundAnswers || {})) {
      if (!answer?.answered) continue;
      const name = players[id]?.name || 'Gæst';
      evening.players[id] = { ...(evening.players[id] || {}), name };
      if (answer.yearError === 0) {
        const exact = evening.exactYears[id] || { id, name, count: 0 };
        evening.exactYears[id] = { ...exact, name, count: exact.count + 1 };
      } else if (Number.isFinite(answer.yearError) && answer.yearError > 0 && (!evening.closestMiss || answer.yearError < evening.closestMiss.error)) {
        evening.closestMiss = { id, name, error: answer.yearError, guess: answer.year, year: card.year, event: timelineLabel(card) };
      }
    }
  }
  function completeEveningGame() {
    const evening = eveningData(), gameId = s.gameId || (s.gameId = createLiveGameId());
    if (evening.completedGameIds.includes(gameId)) return;
    evening.gamesPlayed++;
    evening.completedGameIds.push(gameId);
    if (s.gameNight) s.gameNight = window.QJGameNightPlan.complete(s.gameNight);
    for (const [id, player] of Object.entries(players)) {
      const prior = evening.totals[id] || { id, name: player.name || 'Gæst', points: 0 };
      evening.totals[id] = { id, name: player.name || prior.name, points: prior.points + (Number(player.score) || 0) };
      evening.players[id] = { ...(evening.players[id] || {}), name: player.name || 'Gæst' };
    }
  }
  function eveningSummaryMarkup(en = quizLanguage === 'en') {
    const evening = eveningData();
    const totals = Object.values(evening.totals).sort((a, b) => b.points - a.points);
    const fastest = evening.fastest;
    const streak = evening.longestStreak;
    const exact = Object.values(evening.exactYears).sort((a, b) => b.count - a.count)[0];
    const miss = evening.closestMiss;
    return `<section class="evening-summary"><p class="home-kicker">${en ? 'GAME NIGHT' : 'SPILLEAFTEN'}</p><h1>${en ? 'Evening overview' : 'Aftensoversigt'}</h1><p class="lead" id="evening-games">${evening.gamesPlayed} ${en ? 'games completed' : 'spil gennemført'}</p><h2>${en ? 'Total standings' : 'Samlet stilling'}</h2><ol class="board" id="evening-totals">${totals.map(player => `<li>${esc(player.name)}<span class="p">${player.points}</span></li>`).join('') || `<li>${en ? 'No completed games yet' : 'Ingen afsluttede spil endnu'}</li>`}</ol><div class="evening-highlights"><article><b>${en ? 'Fastest answer' : 'Hurtigste svar'}</b><span id="evening-fastest">${fastest ? `${esc(fastest.name)} · ${(fastest.ms / 1000).toFixed(2)} s` : (en ? 'No answers yet' : 'Ingen svar endnu')}</span></article><article><b>${en ? 'Longest streak' : 'Længste stime'}</b><span id="evening-streak">${streak ? `${esc(streak.name)} · ${streak.count}` : (en ? 'No streak yet' : 'Ingen stime endnu')}</span></article><article><b>${en ? 'Exact years' : 'Præcise årstal'}</b><span id="evening-exact">${exact ? `${esc(exact.name)} · ${exact.count}` : (en ? 'No exact years yet' : 'Ingen præcise årstal endnu')}</span></article><article><b>${en ? 'Closest without a hit' : 'Tættest på uden at ramme'}</b><span id="evening-close">${miss ? `${esc(miss.name)} · ${miss.error} ${en ? 'years off' : 'år fra'} (${miss.guess} → ${miss.year})` : (en ? 'No year guesses yet' : 'Ingen årstalsgæt endnu')}</span></article></div><button class="btn primary" id="share-evening">${en ? 'Share result image' : 'Del resultatbillede'}</button></section>`;
  }
  function showEveningSummary() {
    st = { phase: 'evening-summary', gameType: s.gameType, evening: eveningData() };
    saveHostState(); send(st);
    render(`<div class="screen wide live-host-screen final-screen">${eveningSummaryMarkup()}<div class="next-game-options"><button class="btn primary" id="summary-next-game">${quizLanguage === 'en' ? 'Choose next game in this room' : 'Vælg næste spil i samme rum'}</button><button class="btn" data-home>${quizLanguage === 'en' ? 'Home' : 'Til forsiden'}</button></div></div>`);
    bindEveningShareButton('#share-evening');
    $('#summary-next-game').onclick = showNextGameMenu;
  }
  function bindEveningShareButton(selector) {
    const button = $(selector); if (!button) return;
    button.onclick = async () => {
      button.disabled = true;
      try { const result = await shareEveningResult(eveningData(), quizLanguage); if (result === 'downloaded') toast(quizLanguage === 'en' ? 'Image downloaded.' : 'Billedet er hentet.'); }
      catch (error) { toast(error.message); }
      finally { button.disabled = false; }
    };
  }
  const timelinePublic = () => ({ ...st, answeredIds: Object.keys(answers) });
  function timelineRound(index) {
    const card = s.timelineDeck?.[index];
    if (!card) return finishTimeline();
    clearInterval(tick); clearTimeout(autoTimer); answers = {}; qStart = Date.now();
    const timeline = [...(st.gameType === 'timeline' && Array.isArray(st.timeline) ? st.timeline : s.timelineAnchors)].sort((a, b) => a.year - b.year);
    const gameYears = [...(s.timelineAnchors || []), ...(s.timelineDeck || [])].map(item => item.year).filter(Number.isInteger);
    const floor50 = gameYears.length ? Math.floor(Math.min(...gameYears) / 50) * 50 : 1000;
    const gapRanges = Array.from({ length: timeline.length + 1 }, (_, gap) => ({
      min: gap === 0 ? floor50 : timeline[gap - 1].year,
      max: gap === timeline.length ? new Date().getFullYear() : timeline[gap].year,
    }));
    st = { gameType: 'timeline', phase: 'timeline-question', qi: index, round: index + 1, total: s.timelineDeck.length, card: { id: card.id, event: card.event, event_en: card.event_en, category: card.category, region: card.region, difficulty: card.difficulty }, timeline, timelineStats: st.timelineStats || {}, gapRanges, startsAt: qStart };
    saveHostState();
    const pub = timelinePublic();
    ch.send({ type: 'broadcast', event: 'timeline_round_start', payload: stripPrivate(pub) });
    send(stripPrivate(pub));
    renderTimelineHost();
    scheduleTimelineBots();
  }
  function renderTimelineHost() {
    const card = s.timelineDeck[st.qi];
    const cards = st.timeline.map(item => `<span class="timeline-live-card">${esc(timelineLabel(item))}<b>${item.year}</b></span>`).join('<span aria-hidden="true">←</span>');
    render(`<div class="screen wide live-host-screen"><header class="top"><span>${quizLanguage === 'en' ? 'Timeline' : 'Tidslinjen'} · ${st.round} / ${st.total}</span><span>${quizLanguage === 'en' ? 'No time limit' : 'Uden tidsgrænse'}</span></header><section class="timeline-live-host"><p>${esc(card.category || '')}</p><h1>${esc(timelineLabel(card))}</h1><p>${quizLanguage === 'en' ? 'When did this happen?' : 'Hvornår skete det?'}</p><div class="timeline-live-track">${cards}</div><p id="timeline-count">0 / ${online().length} ${quizLanguage === 'en' ? 'answered' : 'har svaret'}</p><button id="timeline-reveal-now" class="btn primary">${quizLanguage === 'en' ? 'Reveal answers and continue' : 'Vis svar og gå videre'}</button></section></div>`);
    $('#timeline-reveal-now').onclick = revealTimeline;
    broadcastDisplayState(stripPrivate(publicState()));
  }
  function scheduleTimelineBots() {
    clearTestBotAnswers();
    for (const [id, player] of Object.entries(players)) {
      if (!player.testBot || !player.online) continue;
      const timer = testBotTimers.get(id) || {};
      timer.answer = setTimeout(() => {
        if (st.phase !== 'timeline-question' || answers[id]) return;
        const gap = Math.floor(Math.random() * st.gapRanges.length), bounds = st.gapRanges[gap];
        const year = bounds.min + Math.floor(Math.random() * (bounds.max - bounds.min + 1));
        acceptTimelineAnswer({ id, round: st.qi, gap, year });
      }, 250 + Math.floor(Math.random() * 1250));
      testBotTimers.set(id, timer);
    }
  }
  function acceptTimelineAnswer(answer) {
    if (st.phase !== 'timeline-question' || !answer || !Number.isInteger(answer.round) || answer.round !== st.qi || !Number.isInteger(answer.gap) || !Number.isInteger(answer.year) || answers[answer.id]) return;
    const player = players[answer.id];
    if (!player?.online || answer.gap < 0 || answer.gap >= st.gapRanges.length) return;
    const bounds = st.gapRanges[answer.gap];
    if (answer.year < bounds.min || answer.year > bounds.max) return;
    const card = s.timelineDeck[st.qi];
    const scored = window.QJTimelineCore.scoreAnswer({ gap: answer.gap, year: answer.year }, card, st.timeline);
    answers[answer.id] = { gap: answer.gap, year: answer.year, ms: Date.now() - qStart, ...scored };
    saveHostState();
    if ($('#timeline-count')) $('#timeline-count').textContent = `${Object.keys(answers).length} / ${online().length} ${quizLanguage === 'en' ? 'answered' : 'har svaret'}`;
    const update = timelinePublic(); send(stripPrivate(update));
    const connected = online();
    if (connected.length && connected.every(([id]) => answers[id])) revealTimeline();
  }
  function revealTimeline(restoring = false) {
    if (st.phase !== 'timeline-question') return;
    clearInterval(tick); clearTestBotAnswers();
    const card = s.timelineDeck[st.qi];
    const gained = {};
    if (!restoring) for (const [id, answer] of Object.entries(answers)) {
      const result = window.QJTimelineCore.scoreAnswer(answer, card, st.timeline);
      answers[id] = { ...answer, ...result };
      players[id].score += result.points; gained[id] = result.points;
    }
    const nextTimeline = [...st.timeline, card].sort((a, b) => a.year - b.year);
    const answersByPlayer = Object.fromEntries(Object.entries(answers).map(([id, answer]) => [id, { gap: answer.gap, year: answer.year, points: answer.points || 0, gapPoints: answer.gapPoints || 0, yearPoints: answer.yearPoints || 0, correctGap: !!answer.correctGap, yearError: answer.yearError }]));
    const timelineStats = { ...(st.timelineStats || {}) };
    const maxErrorForMiss = Math.max(Math.abs(1000 - card.year), Math.abs(new Date().getFullYear() - card.year));
    for (const id of Object.keys(players)) {
      const previous = timelineStats[id] || { yearError: 0 };
      const answer = answers[id];
      timelineStats[id] = { yearError: previous.yearError + (answer ? answer.yearError : maxErrorForMiss) };
    }
    if (!restoring) recordTimelineHighlights(answers, card);
    const third = (st.round % 3 === 0) && st.round < st.total;
    st = { ...st, phase: 'timeline-reveal', card: { id: card.id, event: card.event, event_en: card.event_en, year: card.year, category: card.category, region: card.region, explanation: card.explanation, explanation_en: card.explanation_en, source_url: card.source_url }, priorTimeline: st.timeline, timeline: nextTimeline, timelineStats, answersByPlayer, correctGaps: window.QJTimelineCore.correctGaps(card.year, nextTimeline.filter(item => item.id !== card.id)), gained, ranking: window.QJTimelineCore.rankPlayers(players, timelineStats), scoreboard: third, nextAt: Date.now() + 7000 };
    saveHostState();
    ch.send({ type: 'broadcast', event: 'timeline_reveal', payload: stripPrivate(st) });
    send(stripPrivate(st));
    render(`<div class="screen wide live-host-screen"><header class="top">${quizLanguage === 'en' ? 'Timeline reveal' : 'Tidslinjen · afsløring'} · ${st.round} / ${st.total}</header><section class="timeline-live-host"><h1>${esc(timelineLabel(st.card))}</h1><h2>${st.card.year}</h2><p>${esc(quizLanguage === 'en' ? st.card.explanation_en || st.card.explanation || '' : st.card.explanation || '')}</p><ol class="board">${st.ranking.map(player => `<li>${esc(player.name)}<span class="p">${player.score}</span></li>`).join('')}</ol><button id="timeline-next" class="btn primary">${st.round === st.total ? (quizLanguage === 'en' ? 'Finish' : 'Afslut spillet') : (quizLanguage === 'en' ? 'Next round' : 'Næste runde')}</button></section></div>`);
    $('#timeline-next').onclick = () => st.round === st.total ? finishTimeline() : timelineRound(st.qi + 1);
    if (st.nextAt) autoTimer = setTimeout(() => { if (st.phase === 'timeline-reveal' && st.round === st.total) finishTimeline(); else if (st.phase === 'timeline-reveal') timelineRound(st.qi + 1); }, Math.max(0, st.nextAt - Date.now()));
  }
  function showTimelineReveal() {
    render(`<div class="screen wide live-host-screen"><header class="top">${quizLanguage === 'en' ? 'Timeline reveal' : 'Tidslinjen · afsløring'} · ${st.round} / ${st.total}</header><section class="timeline-live-host"><h1>${esc(timelineLabel(st.card))}</h1><h2>${st.card.year}</h2><p>${esc(quizLanguage === 'en' ? st.card.explanation_en || st.card.explanation || '' : st.card.explanation || '')}</p><ol class="board">${st.ranking.map(player => `<li>${esc(player.name)}<span class="p">${player.score}</span></li>`).join('')}</ol><button id="timeline-next" class="btn primary">${st.round === st.total ? (quizLanguage === 'en' ? 'Finish' : 'Afslut spillet') : (quizLanguage === 'en' ? 'Next round' : 'Næste runde')}</button></section></div>`);
    $('#timeline-next').onclick = () => st.round === st.total ? finishTimeline() : timelineRound(st.qi + 1);
    if (st.nextAt) autoTimer = setTimeout(() => { if (st.phase === 'timeline-reveal' && st.round === st.total) finishTimeline(); else if (st.phase === 'timeline-reveal') timelineRound(st.qi + 1); }, Math.max(0, st.nextAt - Date.now()));
  }
  function finishTimeline(restoring = false) {
    clearTimeout(autoTimer); autoTimer = null;
    if (!restoring) scheduleInstallPopup(true);
    if (!restoring) rememberTimelineDeck(s.timelineAnchors, s.timelineDeck);
    if (!restoring) completeEveningGame();
    st = { gameType: 'timeline', phase: 'end', timelineStats: st.timelineStats || {}, ranking: window.QJTimelineCore.rankPlayers(players, st.timelineStats || {}) };
    saveHostState(); send(st); releaseWake();
    render(`<div class="screen wide live-host-screen final-screen">${topbar()}<h1 class="title">${quizLanguage === 'en' ? 'Timeline complete' : 'Tidslinjen er færdig'}</h1><ol class="board">${st.ranking.map(player => `<li>${esc(player.name)}<span class="p">${player.score}</span></li>`).join('')}</ol><button class="btn primary" id="timeline-rematch">${quizLanguage === 'en' ? 'Play timeline again' : 'Spil Tidslinjen igen'}</button><button class="btn" id="timeline-next-game">${quizLanguage === 'en' ? 'Choose next game in this room' : 'Vælg næste spil i samme rum'}</button><button class="btn" id="timeline-evening-summary">${quizLanguage === 'en' ? 'Evening overview' : 'Aftensoversigt'}</button><button class="btn" data-home>${quizLanguage === 'en' ? 'Home' : 'Til forsiden'}</button></div>`);
    $('#timeline-rematch').onclick = startTimelineInSameRoom;
    $('#timeline-next-game').onclick = showNextGameMenu;
    $('#timeline-evening-summary').onclick = showEveningSummary;
  }
  function resetSameRoomScores() {
    Object.values(players).forEach(player => { player.score = 0; });
    streaks = {}; answers = {}; cur = null;
    clearTimeout(autoTimer); autoTimer = null; clearTimeout(podiumTimer); podiumTimer = null;
  }
  function startTimelineInSameRoom() {
    const { anchors, deck } = drawTimelineGame(s.timelineRounds || 10);
    if (anchors.length < 3 || deck.length < (s.timelineRounds || 10)) return toast(quizLanguage === 'en' ? `The timeline needs 3 start cards and ${s.timelineRounds || 10} game cards.` : `Tidslinjen kræver 3 startkort og ${s.timelineRounds || 10} spillekort.`);
    s.gameType = 'timeline'; s.timelineAnchors = anchors; s.timelineDeck = deck; s.qs = []; s.gameId = createLiveGameId(); delete s.timelineNotReady;
    resetSameRoomScores(); showTimelineRules();
  }
  function startQuizInSameRoom() {
    const previous = new Set((s.qs || []).map(question => question.id));
    let nextQuestions = pickSet({ ...s, exclude: previous });
    if (nextQuestions.length < s.n) nextQuestions = pickSet({ ...s, exclude: new Set() });
    if (!nextQuestions.length) return toast(quizLanguage === 'en' ? 'No questions are available for this game.' : 'Der er ingen spørgsmål til dette spil.');
    s.gameType = 'quiz'; s.qs = nextQuestions; s.gameId = createLiveGameId(); delete s.customQuizCode; delete s.customQuizTitle; delete s.timelineDeck; delete s.timelineAnchors; delete s.timelineNotReady;
    rememberQuestions(nextQuestions); resetSameRoomScores(); st = { phase: 'lobby' }; send(st); startIntro(0);
  }
  function startPlannedGame(gameType) {
    if (gameType === 'timeline') startTimelineInSameRoom();
    else startQuizInSameRoom();
  }
  function showNextGameMenu() {
    const en = quizLanguage === 'en';
    const { anchors, deck } = drawTimelineGame(s.timelineRounds || 10);
    const anchorsReady = anchors.length >= 3;
    const deckReady = deck.length >= (s.timelineRounds || 10);
    st = { phase: 'next-game', gameType: s.gameType, ranking: st.ranking || ranking(players) };
    saveHostState(); send(st);
    if (s.gameNight?.startedAt && !s.gameNight.continueAfterPlan) {
      const plan = s.gameNight, status = window.QJGameNightPlan.progress(plan);
      const minutesLeft = Math.ceil(status.remainingMs / 60_000);
      if (!status.isOver) {
        const nextType = window.QJGameNightPlan.nextGame(plan, s.gameType);
        const nextLabel = nextType === 'timeline' ? (en ? 'Timeline' : 'Tidslinjen') : 'Quiz';
        const elapsedLabel = en ? `${Math.floor(status.elapsedMs / 60_000)} of ${plan.durationMinutes} minutes · ${plan.completedGames} games completed` : `${Math.floor(status.elapsedMs / 60_000)} af ${plan.durationMinutes} minutter · ${plan.completedGames} spil gennemført`;
        render(`<div class="screen wide live-host-screen final-screen"><section class="game-night-progress"><p class="home-kicker">${en ? 'GAME NIGHT PLAN' : 'SPILLEAFTEN'}</p><h1 class="title">${en ? 'Up next: ' : 'Næste spil: '}${nextLabel}</h1><p class="lead">${elapsedLabel}</p><progress max="100" value="${status.percent}" aria-label="${en ? 'Game night progress' : 'Fremdrift i spilleaften'}"></progress><p class="hint">${en ? `About ${minutesLeft} minutes left in the plan. Everyone stays in the room.` : `Cirka ${minutesLeft} minutter tilbage af planen. Alle bliver i rummet.`}</p></section>${eveningSummaryMarkup(en)}<div class="next-game-options"><button class="btn primary" id="planned-next-game">${en ? `Start ${nextLabel}` : `Start ${nextLabel}`}</button><button class="btn" id="planned-end-night">${en ? 'Finish game night' : 'Afslut spilleaften'}</button></div></div>`);
        bindEveningShareButton('#share-evening');
        $('#planned-next-game').onclick = () => startPlannedGame(nextType);
        $('#planned-end-night').onclick = showEveningSummary;
        return;
      }
      render(`<div class="screen wide live-host-screen final-screen"><section class="game-night-progress"><p class="home-kicker">${en ? 'GAME NIGHT PLAN' : 'SPILLEAFTEN'}</p><h1 class="title">${en ? 'Planned time reached' : 'Den planlagte spilletid er nået'}</h1><p class="lead">${en ? `${plan.completedGames} games completed in this room.` : `${plan.completedGames} spil gennemført i dette rum.`}</p><progress max="100" value="100" aria-label="${en ? 'Game night plan complete' : 'Spilleaftenplan gennemført'}"></progress></section>${eveningSummaryMarkup(en)}<div class="next-game-options"><button class="btn primary" id="planned-end-night">${en ? 'Finish and show evening overview' : 'Afslut og vis aftensoversigt'}</button><button class="btn" id="planned-extend-night">${en ? 'Continue with more games' : 'Fortsæt med flere spil'}</button></div></div>`);
      bindEveningShareButton('#share-evening');
      $('#planned-end-night').onclick = showEveningSummary;
      $('#planned-extend-night').onclick = () => { s.gameNight = { ...s.gameNight, continueAfterPlan: true }; saveHostState(); showNextGameMenu(); };
      return;
    }
    render(`<div class="screen wide live-host-screen final-screen"><h1 class="title">${en ? 'Choose your next game' : 'Vælg næste spil'}</h1><p class="lead">${en ? 'Everyone stays in this room with the same name and player identity. No new QR scan.' : 'Alle bliver i rummet med samme navn og spiller-id. Ingen ny QR-scanning.'}</p>${eveningSummaryMarkup(en)}<div class="next-game-options"><button class="btn primary" id="next-game-quiz">${en ? 'Start a new quiz' : 'Start en ny quiz'}</button><button class="btn" id="next-game-timeline" ${anchorsReady && deckReady ? '' : 'disabled'}>${en ? 'Play the timeline' : 'Spil Tidslinjen'}</button></div>${!anchorsReady || !deckReady ? `<p class="hint">${en ? `Timeline unavailable: ${TIMELINE.filter(card => card.status === 'live').length} cards; at least 13 including 3 start cards are required.` : `Tidslinjen er ikke klar: ${TIMELINE.filter(card => card.status === 'live').length} kort; der kræves mindst 13, herunder 3 startkort.`}</p>` : ''}<button class="btn" id="next-game-summary">${en ? 'Open evening overview' : 'Åbn aftensoversigten'}</button></div>`);
    bindEveningShareButton('#share-evening');
    $('#next-game-quiz').onclick = startQuizInSameRoom;
    $('#next-game-timeline').onclick = () => { if (anchorsReady && deckReady) startTimelineInSameRoom(); };
    $('#next-game-summary').onclick = showEveningSummary;
  }
  function showTimelineRules() {
    const en = quizLanguage === 'en';
    st = { gameType: 'timeline', phase: 'timeline-rules', timelineStats: {}, rulesAutoStartAt: s.autoNext ? Date.now()+8000 : null };
    saveHostState(); send(st);
    render(`<div class="screen wide live-host-screen timeline-rules-host"><header class="top">${en ? 'Timeline' : 'Tidslinjen'}</header><h1>${en ? 'How to play' : 'Sådan spiller I'}</h1><ul><li>${en ? 'Place the event in the timeline and guess its year.' : 'Placér begivenheden på tidslinjen, og gæt årstallet.'}</li><li>${en ? 'Correct gap: 500 points. Year guess: exact +500, within 2 years +300, within 5 years +100.' : 'Rigtigt hul: 500 point. Årstal: præcist +500, inden for 2 år +300, inden for 5 år +100.'}</li><li>${en ? 'No answer gives 0 points. There is no time limit.' : 'Intet svar giver 0 point. Der er ingen tidsgrænse.'}</li><li>${en ? 'Tied points are decided by the lowest total year error.' : 'Ved lige point vinder den med lavest samlet årstalsafvigelse.'}</li></ul><button class="btn primary" id="timeline-rules-start">${en ? 'Start round 1' : 'Start runde 1'}</button></div>`);
    $('#timeline-rules-start').onclick = () => timelineRound(0);
    if(s.autoNext)autoTimer=setTimeout(()=>{if(st.phase==='timeline-rules')timelineRound(0);},8000);
  }
  const online = () => Object.entries(players).filter(([id, p]) => p.online && !removedPlayers.has(id));
  const roomPlayerCount = () => Object.keys(players).filter(id => !removedPlayers.has(id)).length;
  const broadcastDisplayState = state => ch.send({type:'broadcast',event:'display-state',payload:{state:stripPrivate(state||publicState()),connected:online().length,total:roomPlayerCount(),players:Object.entries(players).filter(([id])=>!removedPlayers.has(id)).map(([id,p])=>({id,name:p.name,score:p.score||0,language:p.language||'da',online:!!p.online})),language:quizLanguage,settings:{gameType:s.gameType,rounds:s.gameType==='timeline'?(s.timelineRounds||10):s.qs.length,seconds:s.sek,autoNext:!!s.autoNext}}});
  ch.on('broadcast',{event:'display-start-request'},()=>{if(st.phase==='timeline-rules'){timelineRound(0);return;}if(st.phase!=='lobby'||!online().length||s.timelineNotReady)return;if(s.gameNight&&!s.gameNight.startedAt){s.gameNight=window.QJGameNightPlan.start(s.gameNight);saveHostState();}if(s.gameType==='timeline')showTimelineRules();else startIntro(0);});
  ch.on('broadcast',{event:'display-timeline-advance-request'},()=>{if(st.phase==='timeline-question')revealTimeline();else if(st.phase==='timeline-reveal')$('#timeline-next')?.click();});
  ch.on('broadcast',{event:'display-remove-request'},({payload}={})=>{if(st.phase==='lobby'&&payload?.id)removePlayer(payload.id);});
  ch.on('broadcast',{event:'display-hello'},()=>{broadcastDisplayState();for(const message of scoreboardSnapshot)ch.send({type:'broadcast',event:'display',payload:message});});
  const rejectFullPlayer = id => {
    if (!id || rejectedPlayers.has(id)) return;
    rejectedPlayers.add(id);
    ch.send({ type: 'broadcast', event: 'room-full', payload: { id, limit: MAX_LIVE_PLAYERS } });
  };
  let storageWarningShown = false;
  const saveHostState = () => {
    const saved = window.QJHostState?.save({ code, setup: s, players, removedPlayers: [...removedPlayers], state: st, answers, startsAt: qStart, qStart, streaks, boardView, boardMuted });
    if (!saved && !storageWarningShown) {
      storageWarningShown = true;
      toast(quizLanguage === 'en' ? 'This browser could not save a recovery copy of the game.' : 'Spillet kunne ikke gemmes til genoptagelse i denne browser.');
    }
    return !!saved;
  };

  ch.on('presence', { event: 'sync' }, () => {
    const ps = ch.presenceState();
    const now = Date.now();
    const previouslyOnline = new Set(online().map(([id]) => id));
    Object.values(players).forEach(p => { if (!p.testBot) p.online = false; });
    for (const [id, metas] of Object.entries(ps)) {
      if (id === 'host' || removedPlayers.has(id)) continue;
      const m = metas[0] || {};
      if (m.role === 'display') continue;
      if (!players[id] && (rejectedPlayers.has(id) || roomPlayerCount() >= MAX_LIVE_PLAYERS)) {
        rejectFullPlayer(id);
        continue;
      }
      players[id] = players[id] || { name: String(m.name || 'Gæst').slice(0, 16), score: 0, lastSeen: now };
      players[id].language = m.language === 'en' ? 'en' : 'da';
      if (!Number.isFinite(players[id].lastSeen)) players[id].lastSeen = now;
      players[id].online = !window.QJLivePresence.isOffline(players[id].lastSeen, now);
    }
    if (st.phase === 'q' || st.phase === 'reveal') {
      for (const id of previouslyOnline) if (!players[id]?.online) sendScoreboardMessage({ type: 'quizjagten-player-left', name: players[id]?.name || 'Gæst' });
    }
    if (st.phase === 'lobby') lobby(); else if (st.phase === 'q') { updateCount(); revealIfEveryoneOnlineAnswered(); } else if (st.phase === 'timeline-question') { if ($('#timeline-count')) $('#timeline-count').textContent = `${Object.keys(answers).length} / ${online().length} har svaret`; }
    saveHostState();
  });
  ch.on('broadcast', { event: 'hello' }, ({ payload: hello } = {}) => {
    const id = typeof hello?.playerId === 'string' ? hello.playerId.slice(0, 80) : '';
    if (id && removedPlayers.has(id)) {
      ch.send({ type: 'broadcast', event: 'player-removed', payload: { id } });
      return;
    }
    if (id && !players[id] && (rejectedPlayers.has(id) || roomPlayerCount() >= MAX_LIVE_PLAYERS)) {
      rejectFullPlayer(id);
      return;
    }
    if (id && players[id]) {
      players[id].online = true;
      players[id].lastSeen = Date.now();
      if (typeof hello.name === 'string' && hello.name.trim()) players[id].name = hello.name.trim().slice(0, 16);
      if (st.phase === 'lobby') lobby(); else if (st.phase === 'q') updateCount();
      saveHostState();
    }
    const snapshot = stripPrivate(publicState());
    if (id && answers[id] && st.phase === 'q') snapshot.playerAnswered = id;
    if (id && answers[id] && st.phase === 'timeline-question') snapshot.playerAnswered = id;
    ch.send({ type: 'broadcast', event: 'snapshot', payload: { ...snapshot, playerId: id || undefined } });
  });
  ch.on('broadcast', { event: 'heartbeat' }, ({ payload } = {}) => {
    const id = typeof payload?.id === 'string' ? payload.id.slice(0, 80) : '';
    if (!id) return;
    if (removedPlayers.has(id)) { ch.send({ type: 'broadcast', event: 'player-removed', payload: { id } }); return; }
    const player = players[id];
    if (!player) return;
    const wasOnline = player.online;
    player.online = true;
    player.lastSeen = Date.now();
    if (!wasOnline) {
      if (st.phase === 'lobby') lobby(); else if (st.phase === 'q') { updateCount(); revealIfEveryoneOnlineAnswered(); }
      saveHostState();
    }
  });
  ch.on('broadcast', { event: 'answer' }, ({ payload: a }) => acceptAnswer(a));
  ch.on('broadcast', { event: 'timeline_answer' }, ({ payload: a }) => acceptTimelineAnswer(a));

  function acceptAnswer(a) {
    if (!a || typeof a.id !== 'string' || !a.id || !Number.isInteger(a.qi) || !Number.isInteger(a.choice)) return;
    if (st.phase !== 'q' || st.paused || a.qi !== st.qi) return;
    if (Date.now() >= st.deadline) { reveal('timeout'); return; }
    const player = players[a.id];
    if (!player?.online || a.choice < 0 || a.choice >= st.opts.length) return;
    player.lastSeen = Date.now();
    const nonce = typeof a.nonce === 'string' && a.nonce.length <= 100 ? a.nonce : '';
    const acknowledge = accepted => ch.send({ type: 'broadcast', event: 'answer-ack', payload: { id: a.id, qi: st.qi, nonce, choice: accepted.choice } });
    if (answers[a.id]) { if (answers[a.id].nonce === nonce) acknowledge(answers[a.id]); return; }
    answers[a.id] = { choice: a.choice, ms: Date.now() - qStart, nonce };
    saveHostState();
    updateCount();
    acknowledge(answers[a.id]);
    revealIfEveryoneOnlineAnswered();
  }

  function startTestBot(id) {
    const player = players[id];
    if (!player?.testBot) return;
    player.online = true;
    player.lastSeen = Date.now();
    const timer = testBotTimers.get(id) || {};
    if (!timer.heartbeat) timer.heartbeat = setInterval(() => {
      if (!players[id]?.testBot) return stopTestBot(id);
      players[id].online = true;
      players[id].lastSeen = Date.now();
    }, 5000);
    testBotTimers.set(id, timer);
  }

  function stopTestBot(id) {
    const timer = testBotTimers.get(id);
    if (timer) { clearInterval(timer.heartbeat); clearTimeout(timer.answer); testBotTimers.delete(id); }
  }

  function clearTestBotAnswers() {
    for (const timer of testBotTimers.values()) { clearTimeout(timer.answer); timer.answer = null; }
  }

  function scheduleTestBotAnswers() {
    clearTestBotAnswers();
    if (st.phase === 'timeline-question') return scheduleTimelineBots();
    if (st.phase !== 'q' || !Array.isArray(st.opts) || !st.opts.length) return;
    const correct = Number.isInteger(st._correct) ? st._correct : st.opts.indexOf(cur?.korrekt);
    for (const [id, player] of Object.entries(players)) {
      if (!player.testBot || !player.online || answers[id]) continue;
      const timer = testBotTimers.get(id) || {};
      const remaining = Math.max(0, st.deadline - Date.now());
      if (remaining < 250) continue;
      const delay = Math.floor(300 + Math.random() * Math.max(1, remaining - 550));
      timer.answer = setTimeout(() => {
        if (st.phase !== 'q' || answers[id] || !players[id]?.online) return;
        const isCorrect = Math.random() < 0.6 && correct >= 0;
        const wrong = st.opts.map((_, index) => index).filter(index => index !== correct);
        const choice = isCorrect ? correct : wrong[Math.floor(Math.random() * wrong.length)];
        if (Number.isInteger(choice)) acceptAnswer({ id, qi: st.qi, choice, nonce: `test-${st.qi}-${Date.now()}` });
      }, delay);
      testBotTimers.set(id, timer);
    }
  }

  function addTestPlayers() {
    if (!debugEnabled || st.phase !== 'lobby') return;
    const existing = new Set(Object.values(players).filter(player => player.testBot).map(player => player.botIndex));
    for (let index = 1; index <= 8; index++) {
      if (existing.has(index)) continue;
      const id = `test-${crypto.randomUUID()}`;
      players[id] = {
        name: quizLanguage === 'en' ? `Test player ${index}` : `Testspiller ${index}`,
        score: 0, online: true, lastSeen: Date.now(), language: quizLanguage,
        testBot: true, botIndex: index,
      };
      startTestBot(id);
    }
    lobby();
    saveHostState();
  }

  await new Promise((res, rej) => ch.subscribe(async status => {
    if (status === 'SUBSCRIBED') { await ch.track({ role: 'host' }); res(); }
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') rej(new Error('Kunne ikke forbinde til Supabase'));
  }));

  const localQuery = window.QJLocalTransport?.enabled ? '&dev=1&transport=local' : '';
  const joinUrl = location.origin + location.pathname + '?rum=' + code + localQuery;
  const joinAddress = `${location.host}${location.pathname}`;
  function lobby() {
    const list = Object.entries(players);
    const connected = online();
    if (!$('#roomcode')) {
      render(`<div class="screen wide">${topbar()}<div class="lobby">
        <div><p class="lead">Gå ind på</p><p class="joinurl">${esc(location.host + location.pathname)}</p>
          <p class="lead">og tast koden</p><div class="roomcode" id="roomcode">${code}</div><div id="qr"></div></div>
        <div><h1 class="title" id="pc"></h1><div class="names" id="names"></div>
          ${debugEnabled ? `<details class="debug-test-players"><summary>${quizLanguage === 'en' ? 'Testing tools' : 'Testværktøjer'}</summary><button class="btn" id="add-test-players" type="button">${quizLanguage === 'en' ? 'Add 8 test players' : 'Tilføj 8 testspillere'}</button></details>` : ''}
          <button class="btn primary" id="start" disabled>${s.gameType === 'timeline' ? (quizLanguage === 'en' ? 'Start timeline' : 'Start Tidslinjen') : 'Start quizzen'}</button>
          ${s.gameType === 'timeline' && s.timelineNotReady ? `<p class="hint timeline-readiness-warning">${quizLanguage === 'en' ? 'The room is open for testing, but the timeline needs at least 13 published cards, including 3 start cards.' : 'Rummet er åbent til test, men Tidslinjen kræver mindst 13 udgivne kort, herunder 3 startkort.'}</p>` : ''}
      <p class="explain" style="margin-top:12px">${s.gameType === "timeline" ? (quizLanguage === "en" ? `${s.timelineRounds || 10} rounds · no time limit` : `${s.timelineRounds || 10} runder · uden tidsgrænse`) : `${s.qs.length} spørgsmål · ${s.sek} sekunder pr. spørgsmål`}</p></div></div></div>`);
      const lobbyParts=$$('.lobby > div');lobbyParts[0]?.classList.add('lobby-join');lobbyParts[1]?.classList.add('lobby-roster');const address=$('.joinurl');if(address){address.innerHTML=esc(joinAddress).replaceAll('/','/<wbr>');address.href=joinUrl;address.classList.add('lobby-short-url');}const instruction=$('.lobby-join .lead');if(instruction)instruction.textContent=quizLanguage==='en'?'Scan to join — or go to':'Scan koden – eller gå ind på';const codeHint=$$('.lobby-join .lead')[1];if(codeHint)codeHint.textContent=quizLanguage==='en'?'and enter the code':'og tast koden';const roster=$('.lobby-roster');if(roster){const heading=document.createElement('header');heading.className='lobby-heading';heading.innerHTML=`<h1>${quizLanguage==='en'?'Players':'Spillere'}</h1><strong class="num" id="lobby-player-count">0</strong>`;roster.prepend(heading);}
      loadScript(QR_JS).then(() => new QRCode($('#qr'), { text: joinUrl, width: 500, height: 500, colorDark: '#17205A', colorLight: '#ffffff' })).catch(() => { });
      $('#start').onclick = () => {
        if (s.gameNight && !s.gameNight.startedAt) { s.gameNight = window.QJGameNightPlan.start(s.gameNight); saveHostState(); }
        if (s.gameType === 'timeline') {
          if (s.timelineNotReady) toast(quizLanguage === 'en' ? `Publish 3 start cards and ${s.timelineRounds || 10} timeline cards first.` : `Udgiv 3 startkort og ${s.timelineRounds || 10} tidslinjekort først.`);
          else showTimelineRules();
        } else startIntro(0);
      };
      const addBots = $('#add-test-players');
      if (addBots) addBots.onclick = addTestPlayers;
    }
    $('#pc').textContent = connected.length
      ? connected.length === list.length
        ? `${list.length} ${plural(list.length, quizLanguage === 'en' ? 'player' : 'spiller', quizLanguage === 'en' ? 'players' : 'spillere')}`
        : quizLanguage === 'en' ? `${connected.length} of ${list.length} players connected` : `${connected.length} af ${list.length} spillere tilsluttet`
      : list.length ? (quizLanguage === 'en' ? `0 connected · ${list.length} ${plural(list.length, 'player', 'players')} disconnected` : `0 tilsluttet · ${list.length === 1 ? '1 spiller har' : `${list.length} spillere har`} mistet forbindelsen`) : (quizLanguage === 'en' ? 'Waiting for players' : 'Venter på deltagere');
    $('#lobby-player-count').textContent=String(list.length);
    $('#names').innerHTML = list.map(([id, p],index) => `<span class="lobby-player ${p.online ? 'online' : 'offline'}"><i class="lobby-animal" aria-hidden="true">${['🦊','🦉','🐻','🐇','🐺','🐈','🦅','🦡'][index%8]}</i><span class="player-name"><b>${esc(p.name)}</b><small>${['🦊','🦉','🐻','🐇','🐺','🐈','🦅','🦡'][index%8]} · ${p.language === 'en' ? 'EN' : 'DA'}</small><small class="player-status">${p.online ? (quizLanguage === 'en' ? 'Connected' : 'Tilsluttet') : (quizLanguage === 'en' ? 'Connection lost' : 'Mangler forbindelse')}</small></span><button class="remove-player" type="button" data-remove-player="${esc(id)}" aria-label="${quizLanguage === 'en' ? 'Remove ' : 'Fjern '}${esc(p.name)}">×</button></span>`).join('') || `<div class="lobby-empty"><strong>${quizLanguage==='en'?'Waiting for players':'Venter på deltagere'}</strong><p>${quizLanguage==='en'?'Ask everyone to scan the QR code.':'Bed deltagerne scanne QR-koden med deres telefon.'}</p></div>`;
    $$('[data-remove-player]').forEach(button => { button.onclick = () => {const player=players[button.dataset.removePlayer];if(player&&confirm(quizLanguage==='en'?`Remove ${player.name} from the lobby?`:`Fjern ${player.name} fra lobbyen?`))removePlayer(button.dataset.removePlayer);}; });
    $('#start').disabled = !connected.length || !!s.timelineNotReady;
    broadcastDisplayState({phase:'lobby',total:s.qs.length});
  }

  function removePlayer(id) {
    if (st.phase !== 'lobby' || !players[id]) return;
    stopTestBot(id);
    removedPlayers.add(id);
    rejectedPlayers.clear();
    delete players[id]; delete answers[id]; delete streaks[id];
    ch.send({ type: 'broadcast', event: 'player-removed', payload: { id } });
    lobby();
    saveHostState();
  }

  function startIntro(i, restoring = false) {
    clearTimeout(introTimer);
    const question=s.qs[i]; if(!question)return;
    if(!(restoring&&st.phase==='intro')) {st={phase:'intro',qi:i,total:s.qs.length,category:categoryName(question.kategori),difficulty:question.niveau};saveHostState();send(st);}
    const hue=[...String(st.category||categoryName(question.kategori))].reduce((n,ch)=>(n*31+ch.charCodeAt(0))%360,0);
    render(`<div class="screen wide live-host-screen live-intro"><div class="intro-content" style="--topic-hue:${hue}"><p class="intro-kicker">${quizLanguage==='en'?'GET READY':'GØR JER KLAR'}</p><p class="intro-count">${quizLanguage==='en'?'Question':'Spørgsmål'} ${i+1} ${quizLanguage==='en'?'of':'af'} ${s.qs.length}</p><span class="intro-topic">${esc(st.category||categoryName(question.kategori))}</span><h1>${esc(difficultyName(question.niveau)||'')}</h1><div class="intro-ring" aria-hidden="true"><span>3</span></div></div></div>`);
    let left=3;const ring=$('.intro-ring span');broadcastDisplayState({...st,countdown:left});const countdown=()=>{left--;if(left<=0){clearTimeout(introTimer);nextQ(i);return;}if(ring)ring.textContent=String(left);broadcastDisplayState({...st,countdown:left});introTimer=setTimeout(countdown,1000);};
    introTimer=setTimeout(countdown,1000);
  }
  function nextQ(i, restoring = false) {
    if (restoring) {
      cur = s.qs[i];
      if (!cur || st.phase !== 'q') return;
    } else {
      cur = s.qs[i];
      const { opts, correct, order } = optionsFor(cur);
      answers = {}; qStart = Date.now();
      const optOrder = order;
      st = { phase: 'q', qi: i, qid: cur.id, lang: quizLanguage, optOrder, total: s.qs.length, text: cur.spoergsmaal, phoneQuestionText:s.phoneQuestionText!==false, kat: categoryName(cur.kategori), niv: cur.niveau, opts, startsAt: qStart, deadline: qStart + s.sek * 1000, sek: s.sek };
      st._correct = correct; // sendes ikke til deltagerne
      saveHostState();
      send(stripPrivate(publicState()));
    }
    const opts = st.opts;
    const progress=Array.from({length:s.qs.length},(_,n)=>`<i class="${n<i?'done':n===i?'current':''}"></i>`).join('');
    let hue=0;for(const ch of st.kat)hue=(hue*31+ch.charCodeAt(0))%360;
    render(`<div class="screen wide live-host-screen">${topbar(`Spørgsmål ${i+1} af ${s.qs.length}`, '<span class="timer" id="t"></span>')}
      ${liveHostToolbar()}
      <div class="live-question-progress" data-view="${boardView}" style="--question-count:${s.qs.length}" aria-label="Spørgsmål ${i+1} af ${s.qs.length}">${progress}</div>
      <div class="live-question-layout" data-view="${boardView}"><aside class="live-question-panel" style="--topic-hue:${hue}"><div class="qmeta"><span>${esc(st.kat)}</span>${dots(st.niv)}</div>
        <h2 class="live-side-question">${esc(st.text)}</h2>${tilesHtml(opts)}<p class="explain" id="cnt"></p><div class="live-answer-avatars" id="answer-avatars"></div><button class="btn host-control" id="now">Vis svar nu</button></aside>
        <div class="scoreboard-frame-wrap" id="scoreboard-frame-slot"></div></div></div>`);
    bindLiveToolbar();
    const standingPlayers=Object.entries(players).map(([id,p])=>({id,name:p.name,score:p.score,gain:0,from:p.score,streak:streaks[id]||0,answered:false}));
    const frame=ensureScoreboardFrame();if(!liveScoreboardFullscreen)$('#scoreboard-frame-slot').append(frame);setBoardView(boardView);
    sendScoreboardMessage({type:'quizjagten-question',round:i+1,total:s.qs.length,text:st.text,category:st.kat,options:opts,deadline:st.deadline,seconds:s.sek,concept:localStorage.getItem('quizjagten-board-concept')||'bubbles',players:standingPlayers});
    $$('.tile').forEach(t => t.disabled = true);
    $('#now').onclick = () => reveal('manual');
    updateCount();
    clearInterval(tick);
    const upd = () => { if(st.paused){if($('#t'))$('#t').textContent='Ⅱ';return;}const left = Math.ceil((st.deadline - Date.now()) / 1000); if ($('#t')) $('#t').textContent = Math.max(0, left); if (left <= 0) reveal('timeout'); };
    upd(); tick = setInterval(upd, 250);
    scheduleTestBotAnswers();
  }
  function updateCount() {
    const connected = online();
    const statuses=Object.entries(players).map(([id,p])=>({id,name:p.name,answered:!!answers[id],online:p.online}));
    const answeredCount = connected.filter(([id]) => !!answers[id]).length;
    const disconnectedCount = statuses.filter(player => !player.online).length;
    if ($('#cnt')) $('#cnt').textContent = st.paused?(quizLanguage==='en'?'Quiz paused':'Quizzen er sat på pause'):quizLanguage === 'en'
      ? `${answeredCount} of ${connected.length} answered${disconnectedCount ? ` · ${disconnectedCount} connection lost` : ''}`
      : `${answeredCount} af ${connected.length} har svaret${disconnectedCount ? ` · ${disconnectedCount} mistet forbindelsen` : ''}`;
    const avatars=$('#answer-avatars'); if(avatars)avatars.innerHTML=statuses.map(p=>`<span class="live-answer-avatar ${p.answered?'answered':''} ${p.online?'':'offline'}" title="${esc(p.name)}${p.online?'':quizLanguage === 'en'?' · Connection lost':' · Mistet forbindelse'}">${p.answered?'✓':esc(p.name.slice(0,2).toUpperCase())}</span>`).join('');
    sendScoreboardMessage({type:'quizjagten-answer-status',players:statuses});
  }
  function revealIfEveryoneOnlineAnswered() {
    const connected = online();
    if (st.phase === 'q' && connected.length && connected.every(([id]) => !!answers[id])) reveal('all');
  }
  function reveal(cause = 'manual', restoring = false) {
    if(st.paused)return;
    if (st.phase !== (restoring ? 'reveal' : 'q')) return;
    clearTestBotAnswers();
    clearInterval(tick);
    let correct, gained, counts;
    if (restoring) {
      cur = s.qs[st.qi];
      if (!cur) return;
      correct = st.correct; gained = st.gained || {};
      counts = st.opts.map((_, index) => Object.values(answers).filter(answer => answer.choice === index).length);
      cause = st.cause || cause;
      if (s.autoNext && !Number.isFinite(st.nextAt)) { st.nextAt = Date.now() + 7000; saveHostState(); }
    } else {
      correct = st._correct; gained = {}; counts = st.opts.map(() => 0);
      for (const [id, a] of Object.entries(answers)) {
        if (a.choice >= 0 && a.choice < counts.length) counts[a.choice]++;
        if (!players[id]?.testBot) logAnswer(cur.id, a.choice === correct);
        if (a.choice === correct) {
          streaks[id] = (streaks[id] || 0) + 1;
          const bonus = streaks[id] >= 2 ? 100 * Math.min(streaks[id], 5) : 0;
          const pts = Math.round(500 + 500 * Math.max(0, 1 - a.ms / (s.sek * 1000))) + bonus;
          gained[id] = pts; players[id].score += pts;
        } else streaks[id] = 0;
      }
      for (const id of Object.keys(players)) if (!answers[id]) streaks[id] = 0;
      recordQuizHighlights();
      const rank = ranking(players).map(player => ({ ...player, streak: streaks[player.id] || 0 }));
      const last = st.qi === st.total - 1;
      const revealedAnswers = Object.fromEntries(Object.entries(answers).map(([id, answer]) => [id, answer.choice]));
      const revealAt = Date.now();
      st = { phase: 'reveal', qi: st.qi, qid: cur.id, lang: quizLanguage, optOrder: st.optOrder, total: st.total, opts: st.opts, correct, gained, ranking: rank, answers: revealedAnswers, last, cause, revealAt, nextAt: s.autoNext ? revealAt + 7000 : null };
      saveHostState();
      send(st);
    }
    const last = st.last;
    showRevealBoard=last||((st.qi+1)%Math.max(1,Number(s.boardFrequency)||1)===0);
    const revealView=showRevealBoard?boardView:'question';
    const fastestEntry=Object.entries(answers).sort((a,b)=>a[1].ms-b[1].ms)[0];
    const fastest=fastestEntry?{id:fastestEntry[0],name:players[fastestEntry[0]]?.name||'Gæst',ms:fastestEntry[1].ms}:null;
    const boardPlayers=Object.entries(players).map(([id,p])=>({id,name:p.name,score:p.score,gain:gained[id]||0,from:p.score-(gained[id]||0),streak:streaks[id]||0,answered:!!answers[id],choice:answers[id]?.choice??-1,correct:answers[id]?.choice===correct}));
    const initialCountdown = s.autoNext ? Math.max(0, Math.ceil((st.nextAt - Date.now()) / 1000)) : 0;
    const autoCountdown = s.autoNext ? `<p class="auto-countdown" id="auto-countdown" aria-live="polite">${cause === 'all' ? 'Alle har svaret' : cause === 'timeout' ? 'Tiden er gået' : 'Svarene er vist'} · næste spørgsmål om <b>${initialCountdown}</b> sek.</p>` : '';
    const progress=Array.from({length:st.total},(_,n)=>`<i class="${n<=st.qi?'done':''}"></i>`).join('');
    const fastestHtml=fastest?`<p class="fastest-answer">Hurtigst: <strong>${esc(fastest.name)}</strong> · ${(fastest.ms/1000).toFixed(2)} sek.</p>`:'<p class="fastest-answer">Ingen nåede at svare</p>';
    render(`<div class="screen wide live-reveal live-host-screen">${topbar(`Spørgsmål ${st.qi+1} af ${st.total}`, '')}
      ${liveHostToolbar()}
      <div class="live-question-progress" data-view="${boardView}" style="--question-count:${st.total}" aria-label="Spørgsmål ${st.qi+1} af ${st.total}">${progress}</div>
      <div class="live-question-layout live-reveal-layout" data-view="${revealView}" data-board-show="${showRevealBoard}"><aside class="live-question-panel"><p class="reveal-question">${esc(cur.spoergsmaal)}</p>
        <div class="answer-reveal"><strong>Rigtigt svar:</strong> ${esc(st.opts[correct])}</div>${fastestHtml}
        <button class="btn graphic-fullscreen host-control" id="graphic-fullscreen">⛶ Vis kun grafikken</button>
        <details class="answer-explanation"><summary>Vis svarfordeling og forklaring</summary><div class="tiles reveal-tiles">${st.opts.map((o, i) => `<button class="tile a${i} ${i === correct ? 'right' : 'dim'}" disabled>
        <span class="shape" aria-hidden="true">${SHAPES[i]}</span><span>${esc(o)}</span><span class="cnt">${counts[i]}</span></button>`).join('')}</div>
        <p>${esc(cur.forklaring)}</p></details></aside><div class="scoreboard-frame-wrap" id="scoreboard-frame-slot"></div></div>
      ${autoCountdown}
      <button class="btn primary" id="next">${last ? 'Se vinderen' : 'Næste spørgsmål'}</button>${reportHtml()}</div>`);
    bindLiveToolbar();
    bindReport(cur);
    const board = ensureScoreboardFrame();
    if (!liveScoreboardFullscreen) $('#scoreboard-frame-slot').append(board);
    setBoardView(boardView);
    sendScoreboardMessage({type:'quizjagten-round',round:st.qi+1,total:st.total,last,question:cur.spoergsmaal,category:categoryName(cur.kategori),explanation:cur.forklaring,options:st.opts,correct,counts,fastest,nextIn:initialCountdown,players:boardPlayers});
    $('#graphic-fullscreen').onclick = async () => {
      setBoardView('graphic');
      try {
        ensureScoreboardHost().hidden = false;
        ensureScoreboardHost().append(board);
        await board.requestFullscreen();
        board.contentWindow.postMessage({ type: 'quizjagten-graphic-mode', enabled: true }, location.origin);
      } catch {
        const slot = $('#scoreboard-frame-slot');
        if (slot) slot.append(board);
        ensureScoreboardHost().hidden = true;
        toast('Fuld skærm understøttes ikke i denne browser');
      }
    };
    const advance = () => { clearTimeout(autoTimer); autoTimer = null; last ? finish() : startIntro(st.qi + 1); };
    $('#next').classList.add('host-control'); $('#next').onclick = advance;
    if (s.autoNext) {
      let shown = -1;
      const updateCountdown = () => {
        const left = Math.max(0, Math.ceil((st.nextAt - Date.now()) / 1000));
        if (left !== shown) {
          shown = left;
          sendScoreboardMessage({type:'quizjagten-countdown',seconds:left});
          const counter = $('#auto-countdown');
          if (counter) counter.innerHTML = `Næste spørgsmål om <b>${left}</b> sek.`;
        }
        if (left <= 0) advance();
      };
      updateCountdown();
      if (st.phase === 'reveal') autoTimer = setInterval(updateCountdown, 250);
    }
  }
  function finish(restoring = false) {
    if (!restoring) { completeEveningGame(); st = { phase: 'end', ranking: ranking(players) }; }
    if (!restoring) scheduleInstallPopup(true);
    saveHostState();
    if (!restoring) send(st);
    releaseWake();
    const r = st.ranking;
    const awards=[{place:3,index:2},{place:2,index:1},{place:1,index:0}].filter(item=>item.index<r.length);
    render(`<div class="screen wide live-host-screen final-screen">${topbar()}<h1 class="title">${quizLanguage==='en'?'Final podium':'Podiet'}</h1><div class="podium-layout"><div class="podium-panel"><div id="podium-award" class="podium-award" aria-live="polite"></div><ol class="board" id="final-standings" hidden>${r.map(x=>`<li>${esc(x.name)}<span class="p">${x.score}</span></li>`).join('')}</ol><div class="podium-actions" id="podium-actions" hidden><button class="btn primary" id="again">${quizLanguage === 'en' ? 'Play again with the same players' : 'Spil igen med samme deltagere'}</button><button class="btn" id="next-game">${quizLanguage === 'en' ? 'Choose next game in this room' : 'Vælg næste spil i samme rum'}</button><button class="btn" id="new-room">${quizLanguage === 'en' ? 'Create a new room' : 'Opret nyt rum'}</button><button class="btn" data-home>${quizLanguage === 'en' ? 'Home' : 'Til forsiden'}</button></div><button class="btn podium-skip" id="podium-skip">${quizLanguage==='en'?'Show final standings':'Vis hele stillingen'}</button></div><div class="final-scoreboard-wrap" id="scoreboard-frame-slot"></div></div></div>`);
    const frame=ensureScoreboardFrame();if(!liveScoreboardFullscreen)$('#scoreboard-frame-slot').append(frame);
    sendScoreboardMessage({type:'quizjagten-view-mode',mode:'graphic'});
    sendScoreboardMessage({type:'quizjagten-standings',round:s.qs.length,players:r.map(x=>({id:x.id,name:x.name,score:x.score,from:x.score,gain:0,streak:0}))});
    const showStandings=()=>{clearTimeout(podiumTimer);broadcastDisplayState({phase:'end',podiumComplete:true});$('#podium-award').innerHTML=`<h2>${quizLanguage==='en'?'Final standings':'Endelig stilling'}</h2>`;$('#final-standings').hidden=false;$('#podium-actions').hidden=false;$('#podium-skip').hidden=true;$('#again').onclick=rematch;$('#next-game').onclick=showNextGameMenu;$('#new-room').onclick=()=>{goHome();liveHostSetup();};const summaryButton=document.createElement('button');summaryButton.className='btn';summaryButton.id='evening-summary-open';summaryButton.textContent=quizLanguage==='en'?'Evening overview':'Aftensoversigt';summaryButton.onclick=showEveningSummary;$('#podium-actions').prepend(summaryButton);};
    let awardIndex=0;
    const showAward=()=>{if(awardIndex>=awards.length)return showStandings();const {place,index}=awards[awardIndex++],player=r[index],suffix=place===1?'🥇':place===2?'🥈':'🥉';broadcastDisplayState({phase:'podium',place,name:player.name,score:player.score});$('#podium-award').innerHTML=`<p class="podium-place">${place}. ${quizLanguage==='en'?'place':'plads'}</p><div class="podium-medal">${suffix}</div><h2>${esc(player.name)}</h2><p>${player.score} ${quizLanguage==='en'?'points':'point'}</p>`;podiumTimer=setTimeout(showAward,1800);};
    $('#podium-skip').onclick=showStandings;
    showAward();
  }
  function rematch() {
    for (const [id, player] of Object.entries(players)) if (!player.online) delete players[id];
    if (!online().length) return toast(quizLanguage === 'en' ? 'No players are connected.' : 'Der er ingen tilsluttede deltagere.');
    const previous = new Set(s.qs.map(q => q.id));
    let nextQuestions = s.customQuizCode ? s.qs.slice() : pickSet({ ...s, exclude: previous });
    if (!s.customQuizCode && nextQuestions.length < s.qs.length) nextQuestions = pickSet(s);
    if (!nextQuestions.length) return toast(quizLanguage === 'en' ? 'No questions are available for this game.' : 'Der er ingen spørgsmål til dette spil.');
    s.qs = nextQuestions;
    s.gameId = createGameId();
    rememberQuestions(nextQuestions);
    Object.values(players).forEach(player => { player.score = 0; });
    streaks = {}; answers = {}; cur = null;
    clearTimeout(autoTimer); autoTimer = null;
    st = { phase: 'lobby' };
    send(st);
    startIntro(0);
  }
  presenceTimer = setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const player of Object.values(players)) {
      if (player.online && window.QJLivePresence.isOffline(player.lastSeen, now)) {
        player.online = false;
        changed = true;
        if (st.phase === 'q' || st.phase === 'reveal') sendScoreboardMessage({ type: 'quizjagten-player-left', name: player.name || 'Gæst' });
      }
    }
    if (!changed) return;
    if (st.phase === 'lobby') lobby();
    else if (st.phase === 'q') { updateCount(); revealIfEveryoneOnlineAnswered(); }
    else if (st.phase === 'timeline-question') { const connected = online(); if (connected.length && connected.every(([id]) => answers[id])) revealTimeline(); }
    saveHostState();
  }, 1000);
  Object.entries(players).forEach(([id, player]) => { if (player.testBot) startTestBot(id); });
  if (recovery) {
    if (st.phase === 'lobby') lobby();
    else if (st.phase === 'intro') startIntro(st.qi, true);
    else if (st.phase === 'q') nextQ(st.qi, true);
    else if (st.phase === 'reveal') reveal(st.cause || 'manual', true);
    else if (st.phase === 'end') st.gameType === 'timeline' ? finishTimeline(true) : finish(true);
    else if (st.phase === 'timeline-rules') showTimelineRules();
    else if (st.phase === 'next-game') showNextGameMenu();
    else if (st.phase === 'evening-summary') showEveningSummary();
    else if (st.phase === 'timeline-question') { renderTimelineHost(); scheduleTimelineBots(); }
    else if (st.phase === 'timeline-reveal') showTimelineReveal();
    const snapshot = stripPrivate(publicState());
    if (st.phase === 'q') snapshot.answeredIds = Object.keys(answers);
    ch.send({ type: 'broadcast', event: 'snapshot', payload: snapshot });
    saveHostState();
  } else {
    lobby();
    saveHostState();
  }
}
function stripPrivate(o) { const { _correct, deadline, ...rest } = o; return rest; }

function liveJoin(code = '') {
  if (!CFG.SUPABASE_URL) return liveMissing();
  if (code) {
    try {
      const saved = JSON.parse(localStorage.getItem(`qj-player-${code}`) || 'null');
      if (saved && (!Number.isFinite(saved.savedAt) || Date.now() - saved.savedAt > 12 * 60 * 60 * 1000)) localStorage.removeItem(`qj-player-${code}`);
      if (saved?.playerId && saved?.name && saved?.roomCode === code && Number.isFinite(saved.savedAt) && Date.now() - saved.savedAt <= 12 * 60 * 60 * 1000) {
        livePlayer(code, saved.name, quizLanguage).catch(e => { toast(e.message); goHome(); });
        return;
      }
    } catch { }
  }
  render(`<div class="screen">${topbar()}<h1 class="title">${quizLanguage === 'en' ? 'Join the game' : 'Deltag i spillet'}</h1>
    <div class="field"><label for="code">${ROOM_CODE_LABEL[quizLanguage === 'en' ? 1 : 0]}</label><input type="text" id="code" class="code" maxlength="4" autocomplete="off" value="${esc(code)}"></div>
    <div class="field"><label for="nm">Dit navn</label><input type="text" id="nm" maxlength="16" value="${esc(store.get('navn', ''))}"></div>
    ${BANK_EN ? `<div class="field"><label for="player-language">Sprog / Language</label><select id="player-language"><option value="da" ${quizLanguage === 'da' ? 'selected' : ''}>Dansk</option><option value="en" ${quizLanguage === 'en' ? 'selected' : ''}>English</option></select></div>` : ''}
    <button class="btn primary" id="go">Deltag</button></div>`);
  (code ? $('#nm') : $('#code')).focus();
  $('#go').onclick = () => {
    const c = $('#code').value.trim().toUpperCase(), n = $('#nm').value.trim();
    if (!/^[A-Z0-9]{4}$/.test(c)) return toast(ROOM_CODE_LABEL[quizLanguage === 'en' ? 1 : 0]);
    if (!n) return toast('Skriv dit navn');
    store.set('navn', n);
    quizLanguage = $('#player-language')?.value || quizLanguage;
    document.documentElement.lang = quizLanguage;
    store.set('quizjagten-language', quizLanguage);
    ALL = quizLanguage === 'en' ? BANK_EN : BANK_DA;
    livePlayer(c, n, quizLanguage).catch(e => { toast(e.message); goHome(); });
  };
}

function scanLiveQr() {
  if (!CFG.SUPABASE_URL) return liveMissing();
  const en = quizLanguage === 'en';
  render(`<div class="screen qr-scan-screen">${topbar()}<h1 class="title">${en ? 'Scan a game QR code' : 'Scan quiz-QR-kode'}</h1>
    <p class="lead">${en ? 'Scan it here without opening your phone’s camera app, or choose a QR image.' : 'Scan direkte her uden at åbne telefonens kamera-app, eller vælg et billede af QR-koden.'}</p>
    <video id="qr-video" class="qr-video" playsinline muted hidden></video>
    <p id="qr-status" class="hint" role="status">${en ? 'Allow camera access to scan the code.' : 'Giv adgang til kameraet for at scanne koden.'}</p>
    <div class="qr-actions"><button class="btn primary" id="start-scan">${en ? 'Open scanner' : 'Åbn scanner'}</button>
    <button class="btn" id="choose-qr">${en ? 'Choose QR image' : 'Vælg QR-billede'}</button>
    <input id="qr-image" type="file" accept="image/*" hidden></div>
    <button class="btn" id="enter-code">${en ? 'Enter code instead' : 'Indtast kode i stedet'}</button></div>`);
  const video = $('#qr-video'), status = $('#qr-status');
  let stream = null, active = true, raf = 0, detector;
  cleanup = () => { active = false; cancelAnimationFrame(raf); stream?.getTracks().forEach(track => track.stop()); stream = null; };
  const fail = message => { status.textContent = message; };
  const accept = raw => {
    let code = '';
    try { code = new URL(raw, location.href).searchParams.get('rum') || ''; } catch { }
    if (!code) code = String(raw).trim().toUpperCase();
    code = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (code.length !== 4) return false;
    cleanup?.(); cleanup = null; liveJoin(code); return true;
  };
  const makeDetector = async () => {
    if (!('BarcodeDetector' in window)) throw new Error(en ? 'QR scanning is not supported in this browser. Choose a QR image or enter the code.' : 'QR-scanning understøttes ikke i denne browser. Vælg et QR-billede eller indtast koden.');
    detector = new BarcodeDetector({ formats: ['qr_code'] });
  };
  const startScan = async () => {
    try {
      await makeDetector();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream; video.hidden = false; await video.play();
      $('#start-scan').hidden = true;
      const scan = async () => {
        if (!active) return;
        try { for (const result of await detector.detect(video)) if (accept(result.rawValue)) return; }
        catch { /* Wait for the camera to produce a readable frame. */ }
        if (active) raf = requestAnimationFrame(scan);
      };
      status.textContent = en ? 'Point your camera at the QR code.' : 'Ret kameraet mod QR-koden.';
      scan();
    } catch (error) {
      fail(error.name === 'NotAllowedError' ? (en ? 'Camera access was denied. Choose a QR image or enter the code.' : 'Kameraadgang blev afvist. Vælg et QR-billede eller indtast koden.') : (error.message || (en ? 'Could not start the scanner.' : 'Scanneren kunne ikke startes.')));
    }
  };
  $('#start-scan').onclick = startScan;
  // Choosing “Scan QR code” from the home screen is already a deliberate
  // action, so request camera access immediately instead of requiring a
  // second tap on the scanner screen.
  startScan();
  $('#choose-qr').onclick = () => $('#qr-image').click();
  $('#qr-image').onchange = async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      await makeDetector();
      const bitmap = await createImageBitmap(file);
      const results = await detector.detect(bitmap); bitmap.close?.();
      if (!results.length || !accept(results[0].rawValue)) fail(en ? 'No valid quiz QR code found in that image.' : 'Billedet indeholder ikke en gyldig quiz-QR-kode.');
    } catch (error) { fail(error.message || (en ? 'Could not read that image.' : 'Billedet kunne ikke aflæses.')); }
  };
  $('#enter-code').onclick = () => { cleanup?.(); cleanup = null; liveJoin(); };
}

function bindCustomQuizQrScanner() {
  const dialog = $('#custom-quiz-qr-dialog');
  if (!dialog) return;
  const video = $('#custom-quiz-qr-video');
  const status = $('#custom-quiz-qr-status');
  const codeInput = $('#custom-quiz-code');
  const secretInput = $('#custom-quiz-secret');
  const secretField = secretInput.closest('.field');
  const en = quizLanguage === 'en';
  let stream = null, active = false, frame = 0, detector = null;

  const stop = () => {
    active = false;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    $('#start-custom-quiz-camera').hidden = false;
  };
  const fail = message => { status.textContent = message; };
  const parse = raw => {
    const value = String(raw || '').trim();
    let code = value.toUpperCase(), secret = '';
    if (/^https?:\/\//i.test(value)) {
      let url;
      try { url = new URL(value); } catch { return null; }
      if (url.origin !== location.origin) return null;
      code = (url.searchParams.get('edit') || url.searchParams.get('egen') || '').toUpperCase();
      secret = url.searchParams.get('secret') || '';
    }
    if (!/^[A-F0-9]{8}$/.test(code)) return null;
    if (secret && !/^[A-Fa-f0-9]{32,64}$/.test(secret)) return null;
    return { code, secret };
  };
  const accept = raw => {
    const quiz = parse(raw);
    if (!quiz) {
      fail(en ? 'This is not a Quizjagten quiz QR. Scan the private edit QR or choose its saved image.' : 'Det er ikke en Quizjagten-QR-kode. Scan den private redigerings-QR, eller vælg billedet af den.');
      return false;
    }
    stop();
    if (cleanup === stop) cleanup = null;
    codeInput.value = quiz.code;
    codeInput.dispatchEvent(new Event('input', { bubbles: true }));
    secretInput.value = quiz.secret;
    secretField.hidden = false;
    dialog.close();
    toast(quiz.secret
      ? (en ? 'Quiz code and private key added.' : 'Quizkode og privat nøgle er indsat.')
      : (en ? 'Quiz code added. Enter its private owner key to host it.' : 'Quizkoden er indsat. Skriv den private ejernøgle for at bruge quizzen.'));
    return true;
  };
  const makeDetector = async () => {
    if (!('BarcodeDetector' in window)) throw new Error(en ? 'QR scanning is not supported here. Choose a QR image or enter the details manually.' : 'QR-scanning understøttes ikke her. Vælg et QR-billede, eller indtast oplysningerne manuelt.');
    detector = new BarcodeDetector({ formats: ['qr_code'] });
  };

  $('#scan-custom-quiz').onclick = () => dialog.showModal();
  $('#close-custom-quiz-scan').onclick = () => { stop(); if (cleanup === stop) cleanup = null; dialog.close(); };
  dialog.addEventListener('cancel', () => { stop(); if (cleanup === stop) cleanup = null; });
  $('#start-custom-quiz-camera').onclick = async () => {
    try {
      await makeDetector();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      active = true;
      cleanup = stop;
      $('#start-custom-quiz-camera').hidden = true;
      fail(en ? 'Point the camera at the private quiz QR code.' : 'Ret kameraet mod den private quiz-QR-kode.');
      const scan = async () => {
        if (!active) return;
        try { for (const result of await detector.detect(video)) if (accept(result.rawValue)) return; }
        catch { /* Wait for the camera to produce another frame. */ }
        if (active) frame = requestAnimationFrame(scan);
      };
      scan();
    } catch (error) {
      stop();
      if (cleanup === stop) cleanup = null;
      fail(error.name === 'NotAllowedError'
        ? (en ? 'Camera access was denied. Choose a QR image or enter the details manually.' : 'Kameraadgang blev afvist. Vælg et QR-billede, eller indtast oplysningerne manuelt.')
        : (error.message || (en ? 'Could not start the scanner.' : 'Scanneren kunne ikke startes.')));
    }
  };
  $('#choose-custom-quiz-qr').onclick = () => $('#custom-quiz-qr-image').click();
  $('#custom-quiz-qr-image').onchange = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await makeDetector();
      const bitmap = await createImageBitmap(file);
      const results = await detector.detect(bitmap);
      bitmap.close?.();
      if (!results.length || !accept(results[0].rawValue)) fail(en ? 'No private Quizjagten quiz QR was found in that image.' : 'Billedet indeholder ikke en privat Quizjagten-QR-kode.');
    } catch (error) { fail(error.message || (en ? 'Could not read that image.' : 'Billedet kunne ikke aflæses.')); }
    event.target.value = '';
  };
}

async function livePlayer(code, name, language = quizLanguage) {
  const playerUrl = new URL(location.href); playerUrl.searchParams.set('rum', code); playerUrl.searchParams.delete('styr'); playerUrl.searchParams.delete('vaert');
  history.replaceState(null, '', playerUrl.pathname + playerUrl.search + playerUrl.hash);
  render(`<div class="screen"><p class="loading">Forbinder …</p></div>`);
  const sb = await sbClient();
  const identityKey = `qj-player-${code}`;
  let savedIdentity;
  try { savedIdentity = JSON.parse(localStorage.getItem(identityKey) || 'null'); } catch { savedIdentity = null; }
  let id = typeof savedIdentity?.playerId === 'string' ? savedIdentity.playerId : sessionStorage.getItem('pid-v2');
  if (!id) id = crypto.randomUUID ? crypto.randomUUID().replaceAll('-', '') : Math.random().toString(36).slice(2, 18);
  sessionStorage.setItem('pid-v2', id);
  name = typeof savedIdentity?.name === 'string' && savedIdentity.name.trim() ? savedIdentity.name.trim().slice(0, 16) : name;
  try { localStorage.setItem(identityKey, JSON.stringify({ playerId: id, name, roomCode: code, savedAt: Date.now() })); } catch { }
  const leaveRoom = () => {
    try { localStorage.removeItem(identityKey); } catch { }
    history.replaceState(null, '', location.pathname);
    goHome();
  };
  const ch = sb.channel('quiz-' + code, { config: { broadcast: { self: false }, presence: { key: id } } });
  let myChoice = {}, tick = null, stopHeartbeat = null, gotState = false, rejectedAsFull = false, pendingAnswer = null, answerRetryTimer = null, endTimer = null, currentState = null, roomDisplay = null, answerDeadline = 0, timelineDrafts = {}, timelineVibratedFor = null;
  let lastPosition = null;
  let phoneAudio=null;
  const preparePhoneAudio=()=>{try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(!phoneAudio&&AudioContext)phoneAudio=new AudioContext();if(phoneAudio?.state==='suspended')phoneAudio.resume();}catch{}};
  const playPhoneTone=correct=>{try{preparePhoneAudio();if(!phoneAudio)return;const now=phoneAudio.currentTime,osc=phoneAudio.createOscillator(),gain=phoneAudio.createGain();osc.type='sine';osc.frequency.setValueAtTime(correct?660:260,now);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.07,now+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+.18);osc.connect(gain);gain.connect(phoneAudio.destination);osc.start(now);osc.stop(now+.19);}catch{}};
  keepAwake();
  const resumeWakeLock=()=>{if(document.visibilityState==='visible')keepAwake();};
  document.addEventListener('visibilitychange',resumeWakeLock);
  cleanup = () => { clearInterval(tick); stopHeartbeat?.(); clearTimeout(answerRetryTimer); clearTimeout(endTimer); document.removeEventListener('visibilitychange',resumeWakeLock); sb.removeChannel(ch); };

  let connectionBanner = false;
  const setConnectionBanner = visible => {
    connectionBanner = visible;
    const existing = $('.live-reconnect');
    if (visible && !existing) $('.screen')?.insertAdjacentHTML('afterbegin', `<p class="live-reconnect" role="status">${language === 'en' ? 'Reconnecting…' : 'Forbinder igen …'}</p>`);
    else if (!visible) existing?.remove();
  };
  const wait = (h, p, kind = '') => render(`<div class="screen">${connectionBanner ? `<p class="live-reconnect" role="status">${language === 'en' ? 'Reconnecting…' : 'Forbinder igen …'}</p>` : ''}${topbar(esc(name), code)}<div class="wait ${kind}"><h1>${h}</h1><p>${p}</p></div></div>`);
  const showLobbyWait = state => {
    const roster = Array.isArray(roomDisplay?.players) ? roomDisplay.players : [];
    const playerIndex = Math.max(0, roster.findIndex(player => player.id === id));
    const animals = ['🦊', '🦉', '🐻', '🐇', '🐺', '🐈', '🦅', '🦡'];
    const colors = ['#ff4d6d', '#4dabff', '#ffd23f', '#3ddc97', '#b388ff', '#ff8c42', '#00e5ff', '#ff6ec7'];
    const gameType = roomDisplay?.settings?.gameType || state?.gameType || 'quiz';
    const rounds = Number(roomDisplay?.settings?.rounds || state?.total) || 10;
    const gameName = gameType === 'timeline' ? (language === 'en' ? 'Timeline' : 'Tidslinjen') : (language === 'en' ? 'Quiz' : 'Quiz');
    const count = Number(roomDisplay?.total ?? roster.length) || 0;
    const heading = language === 'en' ? 'You’re in' : 'Du er med';
    const gameLine = `${gameName} · ${rounds} ${language === 'en' ? 'rounds' : 'runder'}`;
    const message = language === 'en' ? `Waiting for the host to start ${gameName}.` : `Venter på, at værten starter ${gameName}.`;
    render(`<div class="screen player-lobby-screen">${connectionBanner ? `<p class="live-reconnect" role="status">${language === 'en' ? 'Reconnecting…' : 'Forbinder igen …'}</p>` : ''}${topbar(esc(name), code)}<main class="player-lobby-wait wait"><span class="player-lobby-animal" style="--player-color:${colors[playerIndex % colors.length]}" aria-hidden="true">${animals[playerIndex % animals.length]}</span><h1>${heading}</h1><p class="player-lobby-game">${gameLine}</p><p>${message}</p>${count ? `<small>${count} ${language === 'en' ? (count === 1 ? 'player in the room' : 'players in the room') : (count === 1 ? 'spiller i rummet' : 'spillere i rummet')}</small>` : ''}</main></div>`);
  };
  function showAnswerRetry() {
    if (!pendingAnswer) return;
    if (currentState?.phase !== 'q' || currentState.qi !== pendingAnswer.qi || Date.now() >= answerDeadline) return wait('Tiden er gået', 'Venter på værtens resultat. Dit svar blev ikke bekræftet.');
    render(`<div class="screen">${topbar(esc(name), code)}<div class="wait"><h1>Svaret er ikke bekræftet</h1><p>Værten har ikke bekræftet dit svar endnu. Prøv at sende det igen.</p><button class="btn primary" id="retry-answer">Prøv igen</button></div></div>`);
    $('#retry-answer').onclick = sendPendingAnswer;
  }
  function sendPendingAnswer() {
    if (!pendingAnswer) return;
    if (currentState?.phase !== 'q' || currentState.qi !== pendingAnswer.qi || Date.now() >= answerDeadline) return wait('Tiden er gået', 'Venter på værtens resultat. Dit svar blev ikke bekræftet.');
    const answer = pendingAnswer;
    clearTimeout(answerRetryTimer); clearInterval(tick);
    wait('Sender svar…', 'Venter på bekræftelse fra værten.');
    answerRetryTimer = setTimeout(() => { if (pendingAnswer === answer) showAnswerRetry(); }, 4000);
    ch.send({ type: 'broadcast', event: 'answer', payload: { id, name, qi: answer.qi, choice: answer.choice, nonce: answer.nonce } }).then(status => {
      if (pendingAnswer === answer && status !== 'ok') showAnswerRetry();
    }).catch(() => { if (pendingAnswer === answer) showAnswerRetry(); });
  }

  ch.on('broadcast', { event: 'answer-ack' }, ({ payload: ack }) => {
    if (!ack || !pendingAnswer || ack.id !== id || ack.qi !== pendingAnswer.qi || ack.nonce !== pendingAnswer.nonce || ack.choice !== pendingAnswer.choice) return;
    clearTimeout(answerRetryTimer); myChoice[ack.qi] = ack.choice; pendingAnswer = null;
    if (currentState?.phase === 'q' && currentState.qi === ack.qi) wait(language==='en'?'Answer locked':'Svar låst', language==='en'?'Your answer is recorded. Waiting for the others…':'Værten har registreret dit svar. Venter på de andre…','answer-locked');
  });

  ch.on('broadcast', { event: 'state' }, ({ payload: s }) => { if (rejectedAsFull) return; gotState = true; setConnectionBanner(false); show(s); });
  ch.on('broadcast', { event: 'display-state' }, ({ payload } = {}) => {
    if (!payload || !Array.isArray(payload.players)) return;
    roomDisplay = payload;
    if (currentState?.phase === 'lobby') showLobbyWait(currentState);
  });
  ch.on('broadcast', { event: 'timeline_round_start' }, ({ payload: s }) => { if (rejectedAsFull) return; gotState = true; setConnectionBanner(false); show(s); });
  ch.on('broadcast', { event: 'timeline_reveal' }, ({ payload: s }) => { if (rejectedAsFull) return; gotState = true; setConnectionBanner(false); show(s); });
  ch.on('broadcast', { event: 'snapshot' }, ({ payload: s }) => {
    if (rejectedAsFull) return;
    if (!s || (s.playerId && s.playerId !== id)) return;
    gotState = true; setConnectionBanner(false);
    if ((s.playerAnswered === id || s.answeredIds?.includes(id)) && s.phase === 'q') myChoice[s.qi] = -1;
    if ((s.playerAnswered === id || s.answeredIds?.includes(id)) && s.phase === 'timeline-question') myChoice[`timeline-${s.qi}`] = true;
    delete s.playerId; delete s.playerAnswered; delete s.answeredIds;
    show(s);
  });
  ch.on('broadcast', { event: 'player-removed' }, ({ payload } = {}) => {
    if (payload?.id !== id) return;
    stopHeartbeat?.(); stopHeartbeat = null; clearTimeout(endTimer);
    wait(language === 'en' ? 'Removed from the lobby' : 'Fjernet fra lobbyen', language === 'en' ? 'The host removed you from this room.' : 'Værten har fjernet dig fra dette rum.');
    endTimer = setTimeout(leaveRoom, 4000);
  });
  ch.on('broadcast', { event: 'room-full' }, ({ payload } = {}) => {
    if (payload?.id !== id) return;
    rejectedAsFull = true;
    stopHeartbeat?.(); stopHeartbeat = null;
    clearInterval(tick); clearTimeout(answerRetryTimer); clearTimeout(endTimer);
    sb.removeChannel(ch);
    wait(language === 'en' ? 'Room is full' : 'Rummet er fuldt', language === 'en'
      ? `This room has reached its limit of ${payload.limit || MAX_LIVE_PLAYERS} players.`
      : `Dette rum har nået grænsen på ${payload.limit || MAX_LIVE_PLAYERS} deltagere.`);
  });
  ch.on('presence', { event: 'sync' }, () => {
    if (!gotState || currentState?.phase === 'end') return;
    const hostOnline = Object.values(ch.presenceState()).some(metas => metas.some(meta => meta.role === 'host'));
    if (!hostOnline) {
      clearTimeout(endTimer);
      setConnectionBanner(true);
      endTimer = setTimeout(() => {
        const hostReturned = Object.values(ch.presenceState()).some(metas => metas.some(meta => meta.role === 'host'));
        if (hostReturned) return;
        setConnectionBanner(false);
        const message = quizLanguage === 'en' ? 'The host has left the quiz.' : 'Værten har forladt quizzen.';
        wait(quizLanguage === 'en' ? 'Quiz ended' : 'Quizzen er afsluttet', message);
        endTimer = setTimeout(leaveRoom, 10000);
      }, 10000);
    } else if (endTimer) {
      clearTimeout(endTimer); endTimer = null;
      setConnectionBanner(false);
    }
  });
  await new Promise((res, rej) => {
    const connectionTimeout = setTimeout(() => rej(new Error(language === 'en' ? 'Could not connect' : 'Kunne ikke forbinde')), 20000);
    ch.subscribe(async status => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ role: 'player', name, language });
        ch.send({ type: 'broadcast', event: 'hello', payload: { playerId: id, name, roomCode: code } });
        stopHeartbeat?.();
        stopHeartbeat = window.QJLivePresence.startHeartbeat(ch, id);
        setConnectionBanner(false);
        clearTimeout(connectionTimeout);
        res();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (currentState?.phase !== 'end') setConnectionBanner(true);
      }
    });
  });
  if (rejectedAsFull) return;
  showLobbyWait(currentState);
  setTimeout(() => { if (!gotState) wait('Ingen vært endnu', `Tjek at koden ${code} er rigtig. Du kommer automatisk med, når værten åbner rummet.`); }, 5000);

  function show(incoming) {
    let s = incoming;
    if (incoming?.phase !== 'end') { clearTimeout(endTimer); endTimer = null; }
    if (incoming?.qid && incoming.lang !== language) {
      const bank = language === 'en' ? BANK_EN : BANK_DA;
      const translated = bank?.find(q => q.id === incoming.qid);
      if (translated) {
        const opts = incoming.optOrder?.map(index => index === 0 ? translated.korrekt : index > 0 ? translated.forkerte[index - 1] : '') ?? incoming.opts;
        s = { ...incoming, text: translated.spoergsmaal, opts, lang: language };
      }
    }
    clearInterval(tick);
    if (s.phase === 'lobby') {
      pendingAnswer = null; myChoice = {}; timelineDrafts = {}; currentState = s;
      clearTimeout(answerRetryTimer); answerRetryTimer = null;
      return showLobbyWait(s);
    }
    if (s.phase === 'next-game') {
      pendingAnswer = null; myChoice = {}; timelineDrafts = {}; currentState = s;
      clearTimeout(answerRetryTimer); answerRetryTimer = null;
      return wait(language === 'en' ? 'Choose the next game' : 'Værten vælger næste spil', language === 'en' ? 'Stay on this page. You remain in the room with the same player identity.' : 'Bliv på siden. Du bliver i rummet med samme spiller-id.');
    }
    if (s.phase === 'evening-summary') {
      const evening = s.evening || {}, totals = Object.values(evening.totals || {}).sort((a, b) => b.points - a.points), fastest = evening.fastest, streak = evening.longestStreak;
      const exact = Object.values(evening.exactYears || {}).sort((a, b) => b.count - a.count)[0], miss = evening.closestMiss;
      render(`<div class="screen evening-phone-summary">${topbar(esc(name), code)}<p class="home-kicker">${language === 'en' ? 'GAME NIGHT' : 'SPILLEAFTEN'}</p><h1>${language === 'en' ? 'Evening overview' : 'Aftensoversigt'}</h1><p>${evening.gamesPlayed || 0} ${language === 'en' ? 'games completed' : 'spil gennemført'}</p><ol class="board">${totals.map(player => `<li>${esc(player.name)}<span class="p">${player.points}</span></li>`).join('')}</ol><ul class="evening-phone-highlights"><li><b>${language === 'en' ? 'Fastest answer' : 'Hurtigste svar'}</b><span>${fastest ? `${esc(fastest.name)} · ${(fastest.ms / 1000).toFixed(2)} s` : '–'}</span></li><li><b>${language === 'en' ? 'Longest streak' : 'Længste stime'}</b><span>${streak ? `${esc(streak.name)} · ${streak.count}` : '–'}</span></li><li><b>${language === 'en' ? 'Exact years' : 'Præcise årstal'}</b><span>${exact ? `${esc(exact.name)} · ${exact.count}` : '–'}</span></li><li><b>${language === 'en' ? 'Closest miss' : 'Tættest på uden at ramme'}</b><span>${miss ? `${esc(miss.name)} · ${miss.error} ${language === 'en' ? 'years' : 'år'}` : '–'}</span></li></ul><button class="btn primary" id="share-evening-phone">${language === 'en' ? 'Share result image' : 'Del resultatbillede'}</button></div>`);
      $('#share-evening-phone').onclick = async event => { const button = event.currentTarget; button.disabled = true; try { const result = await shareEveningResult(evening, language); if (result === 'downloaded') wait(language === 'en' ? 'Image downloaded' : 'Billedet er hentet', language === 'en' ? 'Your result image is ready to share.' : 'Dit resultatbillede er klar til at dele.'); } catch (error) { wait(language === 'en' ? 'Could not create image' : 'Billedet kunne ikke oprettes', error.message); } finally { button.disabled = false; } };
    }
    if (s.phase === 'intro') {
      currentState = s;
      pendingAnswer = null; clearTimeout(answerRetryTimer); answerRetryTimer = null;
      return wait(language === 'en' ? 'Get ready' : 'Gør dig klar', language === 'en' ? 'The next question is starting.' : 'Det næste spørgsmål starter om et øjeblik.');
    }
    if (s.phase === 'q' && s.paused) {
      currentState=s; clearTimeout(answerRetryTimer); answerRetryTimer=null;
      return wait(language==='en'?'Quiz paused':'Quizzen er sat på pause',language==='en'?'The host will resume shortly.':'Værten fortsætter om et øjeblik.');
    }
    if (s.phase === 'q' && currentState?.phase === 'end') { pendingAnswer = null; myChoice = {}; }
    currentState = s;
    if (s.phase === 'timeline-question') {
      const alreadyAnswered = s.answeredIds?.includes(id) || s.playerAnswered === id || myChoice[`timeline-${s.qi}`];
      const eventText = language === 'en' ? (s.card.event_en || s.card.event) : s.card.event;
      if (alreadyAnswered) return wait(language === 'en' ? 'Answer locked' : 'Svar låst', language === 'en' ? 'Your placement is recorded. Waiting for the others…' : 'Din placering er registreret. Venter på de andre…', 'answer-locked');
      let selected = Number.isInteger(timelineDrafts[s.qi]?.gap) ? timelineDrafts[s.qi].gap : -1;
      const initialRange = s.gapRanges[selected] || s.gapRanges[0];
      const draftYear = Number(timelineDrafts[s.qi]?.year);
      const initialYear = selected < 0 ? 0 : Number.isFinite(draftYear) ? Math.max(initialRange.min, Math.min(initialRange.max, draftYear)) : Math.round((initialRange.min + initialRange.max) / 2);
      const gapLabel = index => index === 0
        ? (language === 'en' ? `Before ${s.timeline[0]?.year ?? ''}` : `Før ${s.timeline[0]?.year ?? ''}`)
        : index === s.timeline.length
          ? (language === 'en' ? `After ${s.timeline.at(-1)?.year ?? ''}` : `Efter ${s.timeline.at(-1)?.year ?? ''}`)
          : `${s.timeline[index - 1].year}–${s.timeline[index].year}`;
      const gapButton = index => `<button class="timeline-gap ${index === selected ? 'selected' : ''}" data-gap="${index}" type="button" aria-label="${language === 'en' ? `Place in ${gapLabel(index)}` : `Placér ${gapLabel(index)}`}" aria-pressed="${index === selected}">${index === selected ? '✓ ' : ''}${index + 1} · ${esc(gapLabel(index))}</button>`;
      const cards = gapButton(0) + s.timeline.map((card, index) => `<article class="timeline-phone-card"><b class="num">${card.year}</b><span>${esc(language === 'en' ? card.event_en || card.event : card.event)}</span></article>${gapButton(index + 1)}`).join('');
      render(`<div class="screen live-phone-question timeline-phone">${topbar(`${s.round} / ${s.total}`)}<p class="hint">${esc(s.card.category || '')}</p><h1 class="question">${esc(eventText)}</h1><p>${language === 'en' ? 'Choose a gap, then guess the year.' : 'Vælg et hul, og gæt derefter årstallet.'}</p><div class="timeline-phone-track">${cards}</div><section class="timeline-year-picker" id="timeline-year-picker" ${selected < 0 ? 'hidden' : ''}><label for="timeline-year">${language === 'en' ? 'Your year guess' : 'Dit årstal'}</label><output class="num" id="timeline-year-output" aria-live="polite">${initialYear || '–'}</output><div class="timeline-year-control"><button type="button" data-year-step="-1" aria-label="${language === 'en' ? 'Decrease year by one' : 'Sæt årstallet 1 år ned'}" ${selected < 0 ? 'disabled' : ''}>−1</button><input id="timeline-year" type="range" min="${initialRange.min}" max="${initialRange.max}" value="${initialYear || initialRange.min}" aria-valuetext="${initialYear || ''}" aria-label="${language === 'en' ? 'Year guess' : 'Gæt årstal'}" ${selected < 0 ? 'disabled' : ''}/><button type="button" data-year-step="1" aria-label="${language === 'en' ? 'Increase year by one' : 'Sæt årstallet 1 år op'}" ${selected < 0 ? 'disabled' : ''}>+1</button></div><button class="btn primary" id="timeline-submit" ${selected < 0 ? 'disabled' : ''}>${selected < 0 ? (language === 'en' ? 'Choose a gap first' : 'Vælg først et hul') : (language === 'en' ? 'Lock answer' : 'Lås svar')}</button></section></div>`);
      const range = $('#timeline-year'), output = $('#timeline-year-output'), submit = $('#timeline-submit');
      const yearPicker = $('#timeline-year-picker');
      const placementStatus = document.createElement('p');
      placementStatus.className = 'timeline-placement-status';
      yearPicker.insertBefore(placementStatus, output);
      const updatePlacementStatus = () => { placementStatus.textContent = language === 'en' ? `Placement: ${gapLabel(selected)}` : `Din placering: ${gapLabel(selected)}`; };
      const syncYear = () => { output.value = range.value; output.textContent = formatYear(range.value); range.setAttribute('aria-valuetext', formatYear(range.value)); if (selected >= 0) timelineDrafts[s.qi] = { gap: selected, year: Number(range.value) }; };
      const revealPicker = () => { requestAnimationFrame(() => { const panelTop = window.innerHeight - yearPicker.getBoundingClientRect().height; const rect = document.querySelector(`.timeline-gap[data-gap="${selected}"]`).getBoundingClientRect(); if (rect.bottom > panelTop - 8) window.scrollBy({ top: rect.bottom - panelTop + 16, behavior: 'smooth' }); }); };
      const setGap = button => { selected = Number(button.dataset.gap); const bounds = s.gapRanges[selected]; yearPicker.hidden = false; range.disabled = false; range.min = bounds.min; range.max = bounds.max; range.value = Number.isFinite(timelineDrafts[s.qi]?.year) && timelineDrafts[s.qi].gap === selected ? Math.max(bounds.min, Math.min(bounds.max, timelineDrafts[s.qi].year)) : Math.round((bounds.min + bounds.max) / 2); $$('.timeline-gap').forEach(item => { const active = Number(item.dataset.gap) === selected; item.classList.toggle('selected', active); item.setAttribute('aria-pressed', String(active)); item.textContent = `${active ? '✓ ' : ''}${Number(item.dataset.gap) + 1} · ${gapLabel(Number(item.dataset.gap))}`; }); updatePlacementStatus(); submit.disabled = false; submit.textContent = language === 'en' ? 'Lock answer' : 'Lås svar'; syncYear(); revealPicker(); };
      $$('.timeline-gap').forEach(button => button.onclick = () => setGap(button));
      range.oninput = syncYear;
      $$('[data-year-step]').forEach(button => {
        let delay = null, repeat = null;
        const step = () => { range.value = String(Math.max(Number(range.min), Math.min(Number(range.max), Number(range.value) + Number(button.dataset.yearStep)))); syncYear(); };
        const stop = () => { clearTimeout(delay); clearInterval(repeat); delay = repeat = null; };
        button.onpointerdown = event => { event.preventDefault(); step(); delay = setTimeout(() => { repeat = setInterval(step, 80); }, 400); };
        for (const eventName of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) button.addEventListener(eventName, stop);
        button.onclick = event => { if (event.detail === 0) step(); };
      });
      if (selected >= 0) { updatePlacementStatus(); syncYear(); revealPicker(); }
      submit.onclick = () => { delete timelineDrafts[s.qi]; myChoice[`timeline-${s.qi}`] = true; ch.send({ type: 'broadcast', event: 'timeline_answer', payload: { id, round: s.qi, gap: selected, year: Number(range.value) } }); wait(language === 'en' ? 'Answer locked' : 'Svar låst', language === 'en' ? 'Waiting for the other players…' : 'Venter på de andre spillere…', 'answer-locked'); };
      return;
    }
    if (s.phase === 'timeline-reveal') {
      const mine = s.answersByPlayer?.[id];
      const priorTimeline = s.priorTimeline || [];
      const placementLabel = gap => gap === 0
        ? (language === 'en' ? `Before ${priorTimeline[0]?.year ?? ''}` : `Før ${priorTimeline[0]?.year ?? ''}`)
        : gap === priorTimeline.length
          ? (language === 'en' ? `After ${priorTimeline.at(-1)?.year ?? ''}` : `Efter ${priorTimeline.at(-1)?.year ?? ''}`)
          : `${priorTimeline[gap - 1]?.year ?? ''}–${priorTimeline[gap]?.year ?? ''}`;
      const placementFeedback = mine
        ? `${language === 'en' ? 'Your choice' : 'Dit valg'}: ${placementLabel(mine.gap)} · ${language === 'en' ? 'Correct place' : 'Rigtig plads'}: ${(s.correctGaps || []).map(placementLabel).join(language === 'en' ? ' or ' : ' eller ')}`
        : (language === 'en' ? 'No placement was submitted. The shared timeline still shows the event in its correct place.' : 'Du nåede ikke at vælge en placering. Fællestidslinjen viser stadig begivenheden på dens rigtige plads.');
      const cardText = language === 'en' ? (s.card.event_en || s.card.event) : s.card.event;
      const points = mine?.points || 0, gapPoints = mine?.gapPoints ?? (mine?.correctGap ? 500 : 0), yearPoints = mine?.yearPoints ?? Math.max(0, points - gapPoints);
      const yearError = Number.isFinite(mine?.yearError) ? mine.yearError : null;
      const verdict = !mine ? (language === 'en' ? 'No answer' : 'Intet svar') : mine.correctGap && yearError === 0 ? (language === 'en' ? 'Bullseye!' : 'Ramt plet!') : mine.correctGap || yearError <= 5 ? (language === 'en' ? 'Close!' : 'Tæt på!') : (language === 'en' ? 'Wrong gap' : 'Forkert hul');
      const verdictClass = !mine ? 'no-answer' : mine.correctGap && yearError === 0 ? 'perfect' : mine.correctGap || yearError <= 5 ? 'near' : 'wrong';
      const ranking = Array.isArray(s.ranking) ? s.ranking : [], rank = ranking.findIndex(player => player.id === id) + 1, totalPlayers = ranking.length;
      const placeText = language === 'en' ? (rank === 1 ? `You lead · 1st of ${totalPlayers}` : `${rank || '–'}${rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'} of ${totalPlayers}`) : (rank === 1 ? `Du fører · 1. af ${totalPlayers}` : `${rank || '–'}. af ${totalPlayers}`);
      const topThree = ranking.slice(0, 3).map((player, index) => `<li class="${player.id === id ? 'is-me' : ''}"><span class="timeline-result-rank">${index + 1}</span><span class="timeline-result-name">${esc(player.name)}</span><strong><span class="num" data-count-to="${Number(player.score) || 0}">0</span> p</strong></li>`).join('');
      const yearLine = mine ? (yearError === 0 ? (language === 'en' ? `Year ${mine.year} · exact` : `Årstal ${mine.year} · præcist`) : (language === 'en' ? `Year ${mine.year} · ${yearError} ${yearError === 1 ? 'year' : 'years'} off` : `Årstal ${mine.year} · ${yearError} ${yearError === 1 ? 'år' : 'år'} fra`)) : (language === 'en' ? 'No year guess' : 'Intet årstal gættet');
      render(`<div class="screen live-phone-reveal timeline-result-screen ${verdictClass}">${topbar(esc(name), `<span class="num" data-count-to="${Number(ranking[rank - 1]?.score) || 0}">0</span> p`)}<main class="timeline-result-content"><p class="home-kicker">${language === 'en' ? 'TIMELINE · ROUND RESULT' : 'TIDSLINJEN · RUNDERESULTAT'}</p><h1 class="timeline-result-verdict">${verdict}</h1><p class="timeline-result-event">${esc(cardText)} <span>· ${s.card.year}</span></p><p class="timeline-result-placement">${esc(placementFeedback)}<small>${language === 'en' ? 'The card is added to the shared timeline at its actual date.' : 'Kortet føjes til fællestidslinjen på den rigtige plads efter afsløringen.'}</small></p><section class="timeline-result-points" aria-label="${language === 'en' ? 'Round points' : 'Point i runden'}"><p><span>${mine?.correctGap ? (language === 'en' ? 'Correct gap' : 'Rigtigt hul') : (language === 'en' ? 'Wrong gap' : 'Forkert hul')}</span><strong class="num" data-count-to="${gapPoints}" data-prefix="${gapPoints ? '+' : ''}">${gapPoints ? '+0' : '0'}</strong></p><p><span>${esc(yearLine)}</span><strong class="num" data-count-to="${yearPoints}" data-prefix="${yearPoints ? '+' : ''}">${yearPoints ? '+0' : '0'}</strong></p><p class="timeline-result-total"><span>${language === 'en' ? 'Total' : 'I alt'}</span><strong class="num" data-count-to="${points}" data-prefix="${points ? '+' : ''}">${points ? '+0' : '0'}</strong></p></section><p class="timeline-result-place">${placeText}</p><section class="timeline-result-standing"><h2>${language === 'en' ? 'Top 3' : 'Top 3'}</h2><ol>${topThree}</ol></section></main></div>`);
      animateTimelineCounters(app);
      return;
    }
    if (s.phase === 'q') {
      if (pendingAnswer?.qi === s.qi) return wait('Sender svar…', 'Venter på bekræftelse fra værten.');
      if (myChoice[s.qi] !== undefined) return wait(language === 'en' ? 'Answer locked' : 'Svar låst', language === 'en' ? 'Your answer is recorded. Waiting for the others…' : 'Værten har registreret dit svar. Venter på de andre…', 'answer-locked');
      const deadline = Date.now() + (s.remaining ?? s.sek * 1000);
      answerDeadline = deadline;
      render(`<div class="screen live-phone-question">${topbar(`${s.qi + 1} af ${s.total}`, '<span class="timer" id="t"></span>')}
        ${s.customQuizCode ? `<p class="home-kicker">${language === 'en' ? 'USER-CREATED QUIZ' : 'LAVET AF EN BRUGER'}</p>` : ''}
        ${s.phoneQuestionText===false?'':`<h2 class="question" style="font-size:1.25rem">${esc(s.text)}</h2>`}${tilesHtml(s.opts, 'big')}
        ${s.customQuizCode ? `<section class="custom-report live-custom-report"><p>${language === 'en' ? 'Something wrong with this quiz?' : 'Noget galt med quizzen?'}</p><div class="row"><button class="btn" data-live-report="error">${language === 'en' ? 'Report an error' : 'Meld fejl'}</button><button class="btn" data-live-report="inappropriate">${language === 'en' ? 'Inappropriate content' : 'Upassende indhold'}</button></div><small id="live-report-status" role="status"></small></section>` : ''}</div>`);
      $$('[data-live-report]').forEach(button => button.onclick = async () => {
        const status = $('#live-report-status'); button.disabled = true;
        try { await submitCustomQuizReport(s.customQuizCode, button.dataset.liveReport, language); if (status) status.textContent = language === 'en' ? 'Thanks, your report was received.' : 'Tak, vi har modtaget din melding.'; }
        catch (error) { if (status) status.textContent = error.message || (language === 'en' ? 'Could not send the report.' : 'Meldingen kunne ikke sendes.'); button.disabled = false; }
      });
      const upd = () => { const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); if ($('#t')) $('#t').textContent = left; if (!left) { clearInterval(tick); $$('.tile').forEach(t => t.disabled = true); } };
      upd(); tick = setInterval(upd, 250);
      $$('.tile').forEach(b => b.onclick = () => {
        pendingAnswer = { qi: s.qi, choice: +b.dataset.i, nonce: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}` };
      if(navigator.vibrate)navigator.vibrate(30);else preparePhoneAudio();sendPendingAnswer();
      });
      return;
    }
    if (s.phase === 'reveal') {
      if (pendingAnswer?.qi === s.qi) { pendingAnswer = null; clearTimeout(answerRetryTimer); }
      const mine = s.answers && Object.prototype.hasOwnProperty.call(s.answers, id) ? s.answers[id] : myChoice[s.qi], ok = mine === s.correct, pts = s.gained?.[id] || 0;
      const pos = s.ranking.findIndex(r => r.id === id) + 1;
      const me = s.ranking.find(r => r.id === id);
      const previousPosition=lastPosition;lastPosition=pos||lastPosition;
      if(navigator.vibrate)navigator.vibrate(ok?40:[60,40,60]);else playPhoneTone(ok);
      const resultClass=mine===undefined?'skip':ok?'ok':'no';
      const movement=pos&&previousPosition&&pos<previousPosition?(language==='en'?`Up ${previousPosition-pos} place${previousPosition-pos===1?'':'s'}`:`Op ${previousPosition-pos} plads${previousPosition-pos===1?'':'er'}`):'';
      render(`<div class="screen live-phone-reveal ${resultClass}">${topbar(esc(name), me ? `${me.score} p` : '')}<div class="wait">
        <h1 class="verdict ${resultClass}">${mine === undefined ? (language==='en'?'No answer':'Intet svar') : ok ? `${language==='en'?'Correct':'Rigtigt'} +${pts}` : (language==='en'?'Incorrect':'Forkert')}</h1>
        <p>${language==='en'?'The answer was:':'Svaret var:'} <strong>${esc(s.opts[s.correct])}</strong></p>
        ${pos ? `<p>${language==='en'?'You are in place':'Du ligger nummer'} ${pos} ${language==='en'?'of':'af'} ${s.ranking.length}${movement?` · ${movement}`:''}</p>` : ''}
        ${ok&&me?.streak>=2?`<p class="live-streak-badge">🔥 ${me.streak} ${language==='en'?'correct in a row':'rigtige i træk'}</p>`:''}</div></div>`);
      return;
    }
    if (s.phase === 'end') {
      releaseWake();
      document.removeEventListener('visibilitychange',resumeWakeLock);
      const pos = s.ranking.findIndex(r => r.id === id) + 1;
      render(`<div class="screen">${topbar()}<h1 class="title">${pos === 1 ? 'Du vandt!' : pos ? `Du blev nummer ${pos}` : 'Spillet er slut'}</h1>
        <ol class="board">${s.ranking.map(r => `<li class="${r.id === id ? 'me' : ''}">${esc(r.name)}<span class="p">${r.score}</span></li>`).join('')}</ol><p class="hint">${quizLanguage === 'en' ? 'This quiz closes in 30 seconds if the host does not start a rematch.' : 'Quizzen lukker om 30 sekunder, hvis værten ikke starter et nyt spil.'}</p>
        <button class="btn" data-home>Til forsiden</button></div>`);
      clearTimeout(endTimer); endTimer = setTimeout(leaveRoom, 30000);
    }
  }
}

/* ---------- Opstart ---------- */
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  const btn = $('#install');
  if (btn) btn.hidden = false;
  if ($('#quiz-install-backdrop')) { closeInstallPopup(false); showInstallPopup(); }
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  store.set('quizjagten-installed', true);
  const btn = $('#install');
  if (btn) btn.hidden = true;
  closeInstallPopup(false);
});

async function init() {
  const demoParams = new URLSearchParams(location.search);
  const demoName = demoParams.get('demo');
  const demoAllowedHost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  if (demoName && (demoAllowedHost || demoParams.get('dev') === '1') && window.QJDemoMode) {
    return window.QJDemoMode.start(demoName);
  }
  window.QJAnalytics?.configure({ url: CFG.SUPABASE_URL, key: CFG.SUPABASE_ANON_KEY, version: CFG.APP_VERSION || 'v0.9.0', enabled: CFG.LOG_ANONYM_STATISTIK !== false, errors: CFG.LOG_CLIENT_ERRORS !== false });
  cleanPrivateStorage();
  setInterval(cleanPrivateStorage, 60 * 1000);
  window.QJHostState?.recent(); // Prune expired host recovery records on every app start.
  registerServiceWorker();
  try {
    const res = await fetch('questions.json', { cache: 'no-cache' });
    BANK_DA = await res.json();
  } catch {
    render(`<div class="screen"><h1 class="title">Spørgsmålene kunne ikke hentes</h1><p class="lead">Tjek forbindelsen og genindlæs siden.</p></div>`);
    return;
  }
  try {
    const en = await fetch('questions.en.json', { cache: 'no-cache' });
    if (en.ok) BANK_EN = await en.json();
  } catch { /* English bank is generated separately and is optional. */ }
  try {
    const timeline = await fetch('timeline.json', { cache: 'no-cache' });
    if (timeline.ok) TIMELINE = await timeline.json();
  } catch { TIMELINE = []; }
  if (!BANK_EN) quizLanguage = 'da';
  else if (store.get('quizjagten-language', 'da') === 'en') quizLanguage = 'en';
  document.documentElement.lang = quizLanguage;
  ALL = quizLanguage === 'en' ? BANK_EN : BANK_DA;
  BANK = ALL.filter(q => isPlayableStatus(q.status));
  BANK_MC = BANK.filter(q => q.type !== 'fri');
  document.title = CFG.APP_NAVN;
  const p = new URLSearchParams(location.search);
  if (p.has('egen')) return window.QJCustomQuizPlay.play(p.get('egen'), { language: quizLanguage, onHome: goHome });
  if (p.has('duel')) return receiveChallenge(p);
  if (p.has('styr')) return liveHostSetup(p.get('styr').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4));
  if (p.has('vaert')) return liveHostResumePrompt(p.get('vaert').toUpperCase().slice(0, 4));
  if (p.has('rum')) return liveJoin(p.get('rum').toUpperCase().slice(0, 4));
  if (p.has('scan')) return scanLiveQr();
  switch (p.get('vis')) {
    case 'live': return liveHostSetup();
    case 'tidslinje': return liveHostSetup(null, 'timeline');
    case 'dagens': return openDailyPreview();
  }
  home();
  if (['#alene', '#to', '#selskab'].includes(location.hash)) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}

function showServiceWorkerUpdateNotice() {
  let notice = document.getElementById('sw-update-notice');
  if (notice) return;
  notice = document.createElement('aside');
  notice.id = 'sw-update-notice';
  notice.className = 'sw-update-notice';
  notice.setAttribute('role', 'status');
  notice.setAttribute('aria-live', 'polite');
  const label = document.createElement('span');
  label.textContent = quizLanguage === 'en' ? 'New version — reload to update.' : 'Ny version – genindlæs for at opdatere.';
  const reload = document.createElement('button');
  reload.type = 'button'; reload.className = 'btn primary';
  reload.textContent = quizLanguage === 'en' ? 'Reload' : 'Genindlæs';
  reload.addEventListener('click', () => location.reload());
  notice.append(label, reload);
  document.body.append(notice);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let firstControllerChange = !navigator.serviceWorker.controller;
  const hadControllerAtStart = !firstControllerChange;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (firstControllerChange) firstControllerChange = false;
    else showServiceWorkerUpdateNotice();
  });
  navigator.serviceWorker.register('sw.js').then(registration => {
    if (registration.waiting && hadControllerAtStart) showServiceWorkerUpdateNotice();
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'installed' && hadControllerAtStart) showServiceWorkerUpdateNotice();
      });
    });
  }).catch(() => { });
}
init();
