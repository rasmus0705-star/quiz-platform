const GPSPin = (() => {
  const keys = { admin: 'gps_pin_admin', customer: 'gps_pin_customer' };
  const legacy = 'pin_session';

  function valid(session, role) {
    return !!session?.session_id && Date.parse(session.expires_at) > Date.now() &&
      (role === 'admin' ? session.is_admin === true : session.is_admin === false);
  }

  function migrate() {
    const raw = localStorage.getItem(legacy);
    if (!raw) return;
    try {
      const session = JSON.parse(raw);
      const role = session?.is_admin ? 'admin' : 'customer';
      const current = JSON.parse(localStorage.getItem(keys[role]) || 'null');
      if (valid(session, role) && !valid(current, role)) localStorage.setItem(keys[role], raw);
    } finally { localStorage.removeItem(legacy); }
  }

  function read(role) {
    if (!Object.hasOwn(keys, role)) return null;
    try {
      migrate();
      const session = JSON.parse(localStorage.getItem(keys[role]) || 'null');
      if (valid(session, role)) return session;
      localStorage.removeItem(keys[role]);
    } catch {}
    return null;
  }

  function save(role, session) {
    if (!Object.hasOwn(keys, role) || !valid(session, role)) throw new Error('Ugyldig loginrolle');
    try { migrate(); } catch {}
    localStorage.setItem(keys[role], JSON.stringify(session));
  }

  function clear(role) {
    if (!Object.hasOwn(keys, role)) return;
    try { migrate(); } catch {}
    localStorage.removeItem(keys[role]);
  }

  return { read, save, clear };
})();
