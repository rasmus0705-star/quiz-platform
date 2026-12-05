(() => {
  const session = getPinSession();
  if (!session?.is_admin) {
    location.replace('login.html');
    return;
  }
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false },
    global: { headers: { 'x-session': session.session_id } }
  }).schema('quiz');

  const create = document.getElementById('invite-create');
  const list = document.getElementById('invite-list');
  const output = document.getElementById('invite-link');
  const error = document.getElementById('invite-error');
  const format = new Intl.DateTimeFormat('da-DK', { dateStyle: 'medium', timeStyle: 'short' });
  const labels = { active: 'Klar til brug', used: 'Brugt', cancelled: 'Annulleret', expired: 'Udløbet' };
  let busy = false;

  async function load() {
    const { data, error: failure } = await client.rpc('list_organiser_invitations');
    if (failure) throw failure;
    list.replaceChildren();
    for (const invite of data) {
      const row = document.createElement('li');
      const summary = document.createElement('span');
      summary.textContent = labels[invite.status] + ' · Oprettet ' + format.format(new Date(invite.created_at)) +
        ' · Udløber ' + format.format(new Date(invite.expires_at));
      row.append(summary);
      if (invite.status === 'active') {
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'secondary';
        cancel.textContent = 'Annullér';
        cancel.addEventListener('click', () => void run(cancel, async () => {
          const { data: cancelled, error: failure } = await client.rpc('cancel_organiser_invitation', { p_id: invite.id });
          if (failure) throw failure;
          await load();
          if (!cancelled) error.textContent = 'Invitationen er ikke længere aktiv.';
        }));
        row.append(cancel);
      }
      list.append(row);
    }
    if (!data.length) {
      const row = document.createElement('li');
      row.textContent = 'Her vises de invitationer, du opretter.';
      list.append(row);
    }
  }

  async function run(button, work) {
    if (busy) return;
    busy = true;
    button.disabled = true;
    error.textContent = '';
    try { await work(); }
    catch { error.textContent = 'Handlingen kunne ikke gennemføres. Prøv igen, eller log ind på ny.'; }
    finally { busy = false; button.disabled = false; }
  }

  create.addEventListener('click', () => void run(create, async () => {
    const { data, error: failure } = await client.rpc('create_organiser_invitation');
    if (failure || !data?.token) throw new Error();
    const url = new URL('../invitation.html', location.href);
    url.hash = data.token;
    output.value = url.href;
    document.getElementById('invite-result').hidden = false;
    document.getElementById('invite-feedback').textContent = 'Invitationen er klar til at blive delt.';
    await load();
  }));

  document.getElementById('invite-copy').addEventListener('click', async () => {
    output.select();
    try {
      await navigator.clipboard.writeText(output.value);
      document.getElementById('invite-feedback').textContent = 'Linket er kopieret.';
    } catch {
      document.getElementById('invite-feedback').textContent = 'Linket er markeret. Kopiér det manuelt.';
    }
  });

  load().then(() => {
    document.getElementById('invite-admin').hidden = false;
    document.getElementById('invite-history').hidden = false;
  }).catch(() => { error.textContent = 'Invitationerne kunne ikke hentes. Kontrollér, at dit administratorlogin er aktivt.'; });
})();
