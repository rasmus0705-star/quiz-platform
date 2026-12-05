// quiz-pin-auth – validerer PIN og opretter session
// Env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PIN

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL  = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ADMIN_PIN_ENV = Deno.env.get('ADMIN_PIN') ?? ''

const ALLOWED_ORIGINS = new Set(
  (Deno.env.get('APP_ORIGINS') ?? 'https://rasmus0705-star.github.io,http://localhost:3000,http://localhost:5500,http://127.0.0.1:5500')
    .split(',').map((origin: string) => origin.trim()).filter(Boolean)
)

function corsHeaders(req: Request) {
  const headers = new Headers({
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  })
  const origin = req.headers.get('origin')
  if (origin && ALLOWED_ORIGINS.has(origin)) headers.set('Access-Control-Allow-Origin', origin)
  return headers
}

async function logAttempt(sb: ReturnType<typeof createClient>, target: string, success: boolean) {
  try {
    await sb.schema('quiz').from('login_attempts').insert({ target, success })
  } catch (e) {
    console.error('Kunne ikke logge login-forsøg:', e)
  }
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    'SHA-256', new TextEncoder().encode(text)
  )
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req)
  if (req.method === 'OPTIONS') return new Response(null, { headers })

  if (req.method !== 'POST') return Response.json({ error: 'Ugyldig request' }, { status: 405, headers });

  let body: { quiz_id?: string; customer_id?: string; email?: string; pin?: string }
  try { body = await req.json() } catch {
    return Response.json({ error: 'Ugyldig request' }, { status: 400, headers })
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json({ error: 'Ugyldig request' }, { status: 400, headers });
  }
  const { quiz_id, email, pin } = body;
  let { customer_id } = body;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof pin !== 'string' || !pin.trim() || pin.length > 32 ||
      (customer_id !== undefined && (typeof customer_id !== 'string' || !uuid.test(customer_id))) ||
      (quiz_id !== undefined && (typeof quiz_id !== 'string' || !uuid.test(quiz_id))) ||
      (email !== undefined && (typeof email !== 'string' || email.length > 200 ||
        !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email.trim()))) ||
      [email, customer_id, quiz_id].filter(value => value !== undefined).length > 1) {
    return Response.json({ error: 'Kontrollér dine loginoplysninger.' }, { status: 400, headers });
  }

  const adminLogin = email === undefined && customer_id === undefined && quiz_id === undefined;
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth:{ persistSession:false } });
  const address = email?.trim().toLowerCase();
  if (address) {
    const { data, error } = await sb.schema('quiz').rpc('find_login', { p_email: address });
    if (error) return Response.json({ error: 'Login er midlertidigt utilgængeligt.' }, { status: 503, headers });
    customer_id = data?.[0]?.customer_id;
  }
  const target = customer_id ? 'customer:' + customer_id.toLowerCase() :
    (address ? 'email:' + await sha256(address) : (quiz_id?.toLowerCase() ?? 'admin'));

  // ── Rate-limit: max 5 forkerte forsøg pr. 10 minutter pr. target ──
  const windowStart = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  const { count: recentFails, error: rateLimitErr } = await sb
    .schema('quiz').from('login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('target', target)
    .eq('success', false)
    .gte('created_at', windowStart)

  if (rateLimitErr) {
    console.error('Rate-limit opslag fejlede:', rateLimitErr)
    return Response.json({ error: 'Login er midlertidigt utilgængeligt. Prøv igen om lidt.' }, { status: 503, headers })
  }

  if ((recentFails ?? 0) >= 5) {
    return Response.json(
      { error: 'For mange forkerte forsøg. Prøv igen om 10 minutter.' },
      { status: 429, headers }
    )
  }

  const pinHash  = await sha256(pin.trim())
  const adminHash = await sha256(ADMIN_PIN_ENV.trim())

  let sessionQuizId: string | null = null
  let sessionCustomerId: string | null = null
  let isAdmin = false
  let expiresAt: Date

  // ── Admin-PIN ──────────────────────────────────────────────
  if (adminLogin && ADMIN_PIN_ENV && pinHash === adminHash) {
    isAdmin       = true
    sessionQuizId = null
    expiresAt     = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 dage

  // ── Quiz-PIN ───────────────────────────────────────────────
  } else if (customer_id) {
    const { data: customer, error } = await sb
      .schema('quiz').from('customers')
      .select('id, pin_expires_at')
      .eq('id', customer_id)
      .single()

    if (error || !customer) {
      await logAttempt(sb, target, false)
      return Response.json({ error: 'Forkert login' }, { status: 401, headers })
    }

    const { data: valid, error: verifyErr } = await sb.schema('quiz').rpc('verify_customer_pin', {
      p_customer_id: customer.id,
      p_pin: pin.trim()
    })
    if (verifyErr || !valid) {
      await logAttempt(sb, target, false)
      return Response.json({ error: 'Forkert login' }, { status: 401, headers })
    }
    if (customer.pin_expires_at && new Date(customer.pin_expires_at) < new Date()) {
      await logAttempt(sb, target, false)
      return Response.json({ error: 'PIN er udløbet' }, { status: 401, headers })
    }

    sessionCustomerId = customer.id
    expiresAt = customer.pin_expires_at
      ? new Date(customer.pin_expires_at)
      : new Date(Date.now() + 24 * 60 * 60 * 1000)

  } else if (quiz_id) {
    const { data: quiz, error } = await sb
      .schema('quiz').from('quizzes')
      .select('id, pin_hash, pin_expires_at')
      .eq('id', quiz_id)
      .single()

    if (error || !quiz) {
      return Response.json({ error: 'Forkert login' }, { status: 401, headers })
    }
    if (!quiz.pin_hash || quiz.pin_hash !== pinHash) {
      await logAttempt(sb, target, false)
      return Response.json({ error: 'Forkert login' }, { status: 401, headers })
    }
    if (quiz.pin_expires_at && new Date(quiz.pin_expires_at) < new Date()) {
      await logAttempt(sb, target, false)
      return Response.json({ error: 'PIN er udløbet' }, { status: 401, headers })
    }

    sessionQuizId = quiz_id
    expiresAt     = quiz.pin_expires_at
      ? new Date(quiz.pin_expires_at)
      : new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 timer fallback

  } else {
    await logAttempt(sb, target, false)
    return Response.json({ error: 'Forkert login' }, { status: 401, headers })
  }

  // ── Opret session ─────────────────────────────────────────
  const { data: session, error: sessionErr } = await sb
    .schema('quiz').from('sessions')
    .insert({
      quiz_id   : sessionQuizId,
      customer_id: sessionCustomerId,
      is_admin  : isAdmin,
      expires_at: expiresAt.toISOString()
    })
    .select('id')
    .single()

  if (sessionErr || !session) {
    console.error('Session insert fejl:', sessionErr)
    return Response.json({ error: 'Sessionsoprettelse fejlede' }, { status: 500, headers })
  }

  await logAttempt(sb, target, true)

  return Response.json({
    session_id : session.id,
    is_admin   : isAdmin,
    quiz_id    : sessionQuizId,
    customer_id: sessionCustomerId,
    expires_at : expiresAt.toISOString()
  }, { headers })
})
