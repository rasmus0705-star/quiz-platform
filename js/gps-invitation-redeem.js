(() => {
  const token = location.hash.slice(1);
  if (token) history.replaceState(null, '', location.pathname + location.search);
  const error = document.getElementById('redeem-error');
  if (!/^[0-9a-f]{64}$/.test(token)) {
    error.textContent = 'Åbn hele invitationslinket for at få adgang.';
    return;
  }

  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const claim = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } }).schema('quiz');
  const form = document.getElementById('redeem-invitation');
  const button = document.getElementById('redeem-submit');
  form.hidden = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const name = document.getElementById('organiser-name').value.trim();
    const pin = document.getElementById('organiser-pin').value;
    if (name.length < 2) { error.textContent = 'Skriv dit navn.'; return; }
    if (!/^\d{6,8}$/.test(pin)) { error.textContent = 'PIN skal være på 6–8 cifre.'; return; }
    const confirmation = document.getElementById('repeat-pin');
    if (pin !== confirmation.value) {
      error.textContent = 'De to PIN-koder er forskellige.';
      confirmation.focus();
      return;
    }

    button.disabled = true;
    error.textContent = '';
    try {
      const { data, error: failure } = await client.rpc('redeem_organiser_invitation', {
        p_token: token, p_name: name, p_pin: pin, p_claim: claim
      });
      if (failure) throw failure;
      if (data?.status !== 'ok') {
        error.textContent = 'Invitationen er brugt, annulleret eller udløbet. Bed arrangøren om et nyt link.';
        return;
      }

      const login = new URL('app/login.html', location.href);
      login.searchParams.set('c', data.customer_id);
      document.getElementById('personal-link').value = login.href;
      const editor = new URL('app/customer-editor.html', location.href);
      editor.searchParams.set('q', data.draft_id);
      const open = document.getElementById('open-first-draft');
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
      form.reset();
      form.hidden = true;
      document.getElementById('redeem-done').hidden = false;
      document.getElementById('redeem-title').focus();
    } catch {
      error.textContent = 'Vi kunne ikke åbne invitationen. Prøv igen på denne side.';
    } finally { button.disabled = false; }
  });

  document.getElementById('copy-personal-link').addEventListener('click', async () => {
    const link = document.getElementById('personal-link');
    link.select();
    const status = document.getElementById('copy-status');
    try { await navigator.clipboard.writeText(link.value); status.textContent = 'Loginlinket er kopieret.'; }
    catch { status.textContent = 'Loginlinket er markeret. Kopiér det manuelt.'; }
  });
})();
