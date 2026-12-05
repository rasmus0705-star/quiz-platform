// =============================================================
// api.js – Supabase-klient og hjælpefunktioner
// Kræver: config.js indlæst først, supabase-js fra CDN
// =============================================================

const { createClient } = supabase;
let sb = createClient(SUPABASE_URL, SUPABASE_ANON, { auth:{ persistSession:false } });
let pinRole = 'admin';

function getPinSession() { return GPSPin.read(pinRole); }

function activatePinClient() {
  const session = getPinSession();
  if (!session) return false;
  sb = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth:{ persistSession:false },
    global:{ headers:{ 'x-session':session.session_id } }
  });
  return true;
}

async function getSession(role = pinRole) {
  pinRole = role;
  const session = getPinSession();
  return session ? { type:'pin', ...session } : null;
}

async function signOut() {
  if (getPinSession()) {
    try { await sb.schema('quiz').rpc('end_session'); } catch {}
    GPSPin.clear(pinRole);
  }
  location.href = pinRole === 'admin' ? 'login.html' : 'login.html?mode=customer';
}

// ── Hold-token adgang (ingen login) ──────────────────────────

function getTeamToken() {
  return new URLSearchParams(location.search).get('t')
}

async function getTeamByToken(token) {
  const { data, error } = await sb
    .schema('quiz')
    .rpc('get_team_by_token', { p_token: token })
  return { data, error }
}

// ── Fejllogging ───────────────────────────────────────────────

async function logError(page, message) {
  await sb.schema('quiz').from('errors').insert({ page, message })
}

window.addEventListener('error', e => {
  logError(location.pathname, e.message)
})

// Sletter et løbs deltagerdata (hold, svar, positioner og FOTOS i Storage) via Edge Function 'purge-data'.
// Kun quizmaster/admin må (serveren tjekker sessionen), og løbet må ikke køre.
async function purgeQuizData(quizId, includeTaskImages = false) {
  const s = getPinSession()
  const { data, error } = await sb.functions.invoke('purge-data', {
    body: { quiz_id: quizId, session_id: s?.session_id, include_task_images: includeTaskImages }
  })
  if (error) {
    let msg = 'Sletningen fejlede – prøv igen.'
    try { const b = await error.context.json(); msg = b.error || msg } catch (_) {}
    throw new Error(msg)
  }
  return data
}
