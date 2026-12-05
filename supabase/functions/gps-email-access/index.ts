import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const origins = new Set((Deno.env.get('APP_ORIGINS') ??
  'https://rasmus0705-star.github.io,http://127.0.0.1:5500,http://localhost:5500').split(',').map(value => value.trim()))
const encoder = new TextEncoder()
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function makeCode() {
  const values = new Uint32Array(1)
  do { crypto.getRandomValues(values) } while (values[0] >= 4_294_000_000)
  return String(values[0] % 1_000_000).padStart(6, '0')
}

async function hashCode(secret: string, id: string, code: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode(id + ':' + code))
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') ?? ''
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Vary': 'Origin' })
  if (origins.has(origin)) headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type')
  const respond = (data: unknown, status = 200) => Response.json(data, { status, headers })

  if (!origins.has(origin)) return respond({ error: 'Adgang nægtet.' }, 403)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return respond({ error: 'Ugyldig anmodning.' }, 405)

  const pepper = Deno.env.get('GPS_ACCESS_CODE_SECRET')
  const mailKey = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('GPS_ACCESS_MAIL_FROM')
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!pepper || pepper.length < 32 || !mailKey || !from || !url || !serviceKey) {
    return respond({ error: 'Login med e-mail er midlertidigt utilgængeligt.' }, 503)
  }

  let body: Record<string, unknown>
  try {
    const raw = await req.text()
    if (raw.length > 2000) return respond({ error: 'Anmodningen er for stor.' }, 413)
    body = JSON.parse(raw)
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
  } catch {
    return respond({ error: 'Ugyldig anmodning.' }, 400)
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false } }).schema('quiz')
  try {
    if (body.action === 'send') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email) || email.length > 200 ||
          (body.mode !== 'login' && body.mode !== 'signup') ||
          (body.mode === 'signup' && (name.length < 2 || name.length > 120 || body.consent !== true))) {
        return respond({ error: 'Tjek e-mail, navn og samtykke.' }, 400)
      }
      const id = crypto.randomUUID()
      const code = makeCode()
      const { data: reserved, error } = await db.rpc('reserve_email_access', {
        p_id: id, p_email: email, p_name: body.mode === 'signup' ? name : null, p_hash: await hashCode(pepper, id, code)
      })
      if (error) throw error
      if (!reserved) return respond({ error: 'Der er sendt for mange koder. Vent lidt, og prøv igen.' }, 429)

      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: { Authorization: 'Bearer ' + mailKey, 'Content-Type': 'application/json', 'Idempotency-Key': 'gps-access/' + id },
        body: JSON.stringify({
          from, to: [email], subject: 'Din kode til GPS Jagten',
          text: 'Din engangskode til GPS Jagten er ' + code + '. Den gælder i 10 minutter. Hvis du ikke bad om koden, kan du ignorere denne e-mail.'
        })
      })
      if (!sent.ok) throw new Error('Mail service rejected the request')
      return respond({ challenge_id: id })
    }

    if (body.action === 'verify') {
      const id = typeof body.challenge_id === 'string' ? body.challenge_id : ''
      const code = typeof body.code === 'string' ? body.code.trim() : ''
      if (!uuid.test(id) || !/^\d{6}$/.test(code)) return respond({ error: 'Skriv koden på seks cifre.' }, 400)
      const { data, error } = await db.rpc('finish_email_access', { p_id: id, p_hash: await hashCode(pepper, id, code) })
      if (error || !data) throw new Error('Could not complete email access')
      return respond(data)
    }

    return respond({ error: 'Ugyldig anmodning.' }, 400)
  } catch {
    return respond({ error: 'E-mailadgang er midlertidigt utilgængelig. Prøv igen om lidt.' }, 503)
  }
})
