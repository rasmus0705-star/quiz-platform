(() => {
  const panel = document.getElementById('email-access');
  if (!GPS_EMAIL_ACCESS_ENABLED || !panel) return;

  const start = document.getElementById('email-access-start');
  const verify = document.getElementById('email-access-verify');
  const email = document.getElementById('access-email');
  const name = document.getElementById('access-name');
  const code = document.getElementById('access-code');
  const message = document.getElementById('access-message');
  const error = document.getElementById('access-error');
  const returning = new URLSearchParams(location.search).get('login') === 'email';
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
  let challenge = null;
  let busy = false;

  document.getElementById('form').hidden = true;
  panel.hidden = false;
  document.getElementById('access-lead').textContent = returning
    ? 'Få en ny engangskode, og fortsæt med dine GPS-løb.'
    : 'Bekræft din e-mail med en engangskode, og åbn dit første GPS-løb med det samme.';
  if (returning) {
    document.getElementById('access-title').textContent = 'Log ind med e-mail';
    document.querySelectorAll('[data-signup-field]').forEach(element => { element.hidden = true; });
    name.required = false;
    document.getElementById('access-consent').required = false;
  }

  function showError(text) { error.textContent = text; }

  async function invoke(body) {
    const { data, error: failure } = await client.functions.invoke('gps-email-access', { body });
    if (!failure && data) return data;
    let reason;
    try { reason = (await failure?.context?.json())?.error; } catch {}
    throw new Error(reason || 'Kunne ikke kontakte GPS Jagten. Prøv igen om lidt.');
  }

  async function run(button, work) {
    if (busy) return;
    busy = true;
    button.disabled = true;
    showError('');
    try { await work(); }
    catch (failure) { showError(failure.message); }
    finally { busy = false; button.disabled = false; }
  }

  async function sendCode(button) {
    await run(button, async () => {
      const address = email.value.trim();
      const response = await invoke({
        action: 'send', mode: returning ? 'login' : 'signup', email: address,
        name: name.value.trim(), consent: document.getElementById('access-consent').checked,
      });
      if (!response.challenge_id) throw new Error('Koden kunne ikke sendes. Prøv igen.');
      challenge = response.challenge_id;
      message.textContent = 'Koden er sendt til ' + address + '. Den gælder i 10 minutter.';
      start.hidden = true;
      verify.hidden = false;
      code.value = '';
      code.focus();
    });
  }

  start.addEventListener('submit', event => {
    event.preventDefault();
    void sendCode(event.submitter || start.querySelector('button[type="submit"]'));
  });
  document.getElementById('access-resend').onclick = event => void sendCode(event.currentTarget);
  document.getElementById('access-change').onclick = () => {
    if (busy) return;
    challenge = null;
    verify.hidden = true;
    start.hidden = false;
    showError('');
    email.focus();
  };

  verify.addEventListener('submit', event => {
    event.preventDefault();
    const button = event.submitter || verify.querySelector('button[type="submit"]');
    void run(button, async () => {
      const data = await invoke({ action: 'verify', challenge_id: challenge, code: code.value });
      if (data.status === 'use_pin') throw new Error('Denne e-mail er tilknyttet et eksisterende PIN-login. Brug dit oprindelige loginlink.');
      if (data.status === 'needs_signup') {
        document.getElementById('access-signup-link').hidden = false;
        throw new Error('Der er endnu ingen e-mailadgang til denne adresse.');
      }
      if (data.status !== 'ok') throw new Error('Koden er forkert eller udløbet. Bed om en ny kode, hvis du har brug for det.');
      localStorage.setItem('pin_session', JSON.stringify({
        session_id: data.session_id, customer_id: data.customer_id, expires_at: data.expires_at,
        is_admin: false, login_method: 'email',
      }));
      if (data.draft_id) {
        localStorage.setItem('ced_step', '2');
        location.assign('app/customer-editor.html?q=' + encodeURIComponent(data.draft_id));
      } else location.assign('app/customer-overview.html');
    });
  });
})();
