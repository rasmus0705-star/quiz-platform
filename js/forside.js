(() => {
  const video = document.querySelector('.film');
  const film = document.querySelector('[data-film]');
  const poster = film?.querySelector('.film-poster-image');
  const toggle = document.querySelector('[data-film-toggle]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const syncVideo = () => {
    if (!video || !toggle) return;
    if (reduced.matches && !video.dataset.userPlay) {
      video.pause(); film.classList.add('film-poster'); if (poster) poster.hidden = false;
    } else if (!video.dataset.failed) {
      film.classList.remove('film-poster'); if (poster) poster.hidden = true; video.play().catch(() => {});
    }
    toggle.textContent = video.paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', video.paused ? 'Afspil film' : 'Sæt film på pause');
    toggle.setAttribute('aria-pressed', String(!video.paused));
  };
  if (video && film) {
    video.addEventListener('error', () => { video.dataset.failed = 'true'; film.classList.add('film-failed', 'film-poster'); if (poster) poster.hidden = false; syncVideo(); });
    video.addEventListener('loadeddata', () => film.classList.add('film-ready'));
    poster?.addEventListener('error', () => { poster.hidden = true; });
    const toggleVideo = () => {
      if (video.paused) { video.dataset.userPlay = 'true'; film.classList.remove('film-poster'); if (poster) poster.hidden = true; video.play().catch(() => {}); }
      else video.pause();
    };
    toggle?.addEventListener('click', toggleVideo);
    video.addEventListener('click', toggleVideo);
    video.addEventListener('play', syncVideo); video.addEventListener('pause', syncVideo);
    reduced.addEventListener?.('change', syncVideo); syncVideo();
  }

  const sheet = document.querySelector('[data-code-sheet]');
  const digits = [...document.querySelectorAll('[data-code-digit]')];
  document.querySelector('[data-open-code]')?.addEventListener('click', () => { sheet?.showModal(); digits[0]?.focus(); });
  const distribute = (text, start = 0) => {
    const chars = String(text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4 - start);
    [...chars].forEach((char, offset) => { if (digits[start + offset]) digits[start + offset].value = char; });
    const next = Math.min(start + chars.length, digits.length - 1); digits[next]?.focus();
  };
  digits.forEach((input, index) => {
    input.addEventListener('input', () => {
      const value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      input.value = value.slice(-1);
      if (value.length > 1) distribute(value, index);
      else if (input.value && index < digits.length - 1) digits[index + 1].focus();
      input.closest('form')?.querySelector('[data-code-message]')?.replaceChildren();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Backspace') {
        event.preventDefault();
        if (input.value) input.value = '';
        else if (index > 0) { digits[index - 1].focus(); digits[index - 1].value = ''; }
      } else if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); digits[index - 1].focus(); }
      else if (event.key === 'ArrowRight' && index < digits.length - 1) { event.preventDefault(); digits[index + 1].focus(); }
    });
    input.addEventListener('paste', event => { event.preventDefault(); distribute(event.clipboardData?.getData('text') || '', index); });
  });
  sheet?.addEventListener('click', event => { if (event.target === sheet) sheet.close(); });
  let touchStartY = null;
  sheet?.addEventListener('touchstart', event => { touchStartY = event.changedTouches[0]?.clientY ?? null; }, { passive: true });
  sheet?.addEventListener('touchend', event => { const endY = event.changedTouches[0]?.clientY; if (touchStartY !== null && endY - touchStartY > 90) sheet.close(); touchStartY = null; }, { passive: true });

  document.querySelectorAll('[data-code-form]').forEach(form => {
    const field = form.querySelector('#nav-code');
    field?.addEventListener('input', () => { field.value = field.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); form.querySelector('[data-code-message]')?.replaceChildren(); });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const inputs = [...form.querySelectorAll('[data-code-digit]')];
      const code = inputs.length ? inputs.map(input => input.value).join('') : (field?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const message = form.querySelector('[data-code-message]');
      if (code.length !== 4) {
        if (message) message.textContent = 'Koden har fire tegn. Til et GPS-løb scanner I QR-koden på holdkortet.';
        (inputs.find(input => !input.value) || field)?.focus(); return;
      }
      location.href = `quiz-jagten/?rum=${encodeURIComponent(code)}`;
    });
  });
  document.querySelector('[data-scan]')?.addEventListener('click', () => { location.href = 'quiz-jagten/?scan=1'; });
})();