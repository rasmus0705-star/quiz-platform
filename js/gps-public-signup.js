(() => {
  const form = document.getElementById('form');
  const get = id => document.getElementById(id);
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } }).schema('quiz');
  const request = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');

  const errors = {
    existing: 'Der kan allerede være adgang til denne e-mail. Brug dit personlige loginlink, eller kontakt GPS Jagten for hjælp.',
    daily_limit: 'Dagens pladser er brugt. Prøv igen efter midnat dansk tid.',
    invalid: 'Kontrollér navn, e-mail, telefon og PIN, og prøv igen.',
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = get('go');
    if (button.disabled) return;
    const value = id => get(id).value.trim();
    const pin = value('pin');
    const error = get('err');
    error.textContent = '';
    if (pin !== value('repeat-pin')) {
      error.textContent = 'De to PIN-koder er forskellige.';
      get('repeat-pin').focus();
      return;
    }
    const phone = value('phone');
    if (!/^[+0-9 ().-]+$/.test(phone) || !/^\d{8,15}$/.test(phone.replace(/\D/g, ''))) {
      error.textContent = 'Skriv et gyldigt telefonnummer.';
      get('phone').focus();
      return;
    }
    button.disabled = true;
    button.textContent = 'Opretter adgang…';
    try {
      const { data, error: failure } = await client.rpc('register_public_organiser', {
        p_request: request,
        p_name: value('name'), p_email: value('email'), p_org: value('org'), p_phone: phone,
        p_event_type: value('type'), p_expected: value('date') || null, p_message: value('msg'),
        p_pin: pin, p_consent: get('consent').checked, p_website: value('website')
      });
      if (failure) throw failure;
      if (data?.status !== 'ok') {
        error.textContent = errors[data?.status] || 'Kunne ikke oprette adgang. Prøv igen.';
        return;
      }

      const login = new URL('app/login.html', location.href);
      login.searchParams.set('c', data.customer_id);
      const editor = new URL('app/customer-editor.html', location.href);
      editor.searchParams.set('q', data.draft_id);
      get('signup-login').value = login.href;
      const open = get('open-first-draft');
      try {
        localStorage.setItem('pin_session', JSON.stringify({
          session_id: data.session_id, customer_id: data.customer_id, expires_at: data.expires_at, is_admin: false
        }));
        localStorage.setItem('ced_step', '2');
        open.href = editor.href;
      } catch {
        open.href = login.href;
        open.textContent = 'Log ind med din PIN';
      }
      get('done-name').textContent = value('name').split(/\s+/)[0];
      form.reset();
      form.hidden = true;
      get('done').hidden = false;
      get('done-title').focus();
    } catch {
      error.textContent = 'Kunne ikke oprette adgang. Prøv igen på denne side.';
    } finally {
      button.disabled = false;
      button.textContent = 'Opret gratis adgang';
    }
  });

  get('copy-signup-login').addEventListener('click', async () => {
    const link = get('signup-login');
    link.select();
    const status = get('copy-status');
    try { await navigator.clipboard.writeText(link.value); status.textContent = 'Loginlinket er kopieret.'; }
    catch { status.textContent = 'Linket er markeret. Kopiér det manuelt.'; }
  });
})();
