'use strict';

(() => {
  const PREFIX = 'qj-host-';
  const MAX_AGE = 12 * 60 * 60 * 1000;
  const key = code => PREFIX + code;

  function read(code) {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key(code)) || 'null'); }
    catch { localStorage.removeItem(key(code)); return null; }
    if (!saved) return null;
    if (!Number.isFinite(saved.savedAt) || Date.now() - saved.savedAt > MAX_AGE) {
      localStorage.removeItem(key(code));
      return null;
    }
    if (saved.version !== 1 || saved.code !== code || !saved.setup || !Array.isArray(saved.setup.qs) || !saved.state || !['lobby', 'intro', 'q', 'reveal', 'end'].includes(saved.state.phase)) return null;
    return saved;
  }

  function recent() {
    const records = [];
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const storageKey = localStorage.key(i);
      if (!storageKey?.startsWith(PREFIX)) continue;
      const saved = read(storageKey.slice(PREFIX.length));
      if (saved) records.push(saved);
    }
    return records.sort((a, b) => b.savedAt - a.savedAt);
  }

  function save(record) {
    try {
      localStorage.setItem(key(record.code), JSON.stringify({ ...record, version: 1, savedAt: Date.now() }));
      return true;
    } catch { return false; }
  }

  function remove(code) { localStorage.removeItem(key(code)); }

  window.QJHostState = Object.freeze({ read, recent, save, remove });
})();
