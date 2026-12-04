(() => {
  const mobile = matchMedia('(max-width: 767px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const film of document.querySelectorAll('[data-demo-film]')) {
    const video = film.querySelector('video');
    const toggle = film.querySelector('[data-demo-toggle]');
    const error = film.querySelector('.demo-film-error');
    let started = false;
    let manual = false;
    const play = async () => {
      if (!video.hasAttribute('src')) video.src = video.dataset.src;
      try { await video.play(); } catch { /* The play control remains available. */ }
    };
    video.addEventListener('play', () => { started = true; toggle.textContent = 'Sæt på pause'; });
    video.addEventListener('pause', () => { toggle.textContent = started ? 'Afspil igen' : toggle.dataset.label; });
    video.addEventListener('error', () => {
      video.removeAttribute('src');
      video.load();
      toggle.hidden = true;
      error.hidden = false;
    });
    toggle.addEventListener('click', () => {
      manual = true;
      if (video.paused) void play();
      else video.pause();
    });
    const adapt = () => {
      if (manual) return;
      if (mobile.matches || reduced.matches) {
        video.pause();
        if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
        started = false;
        toggle.textContent = toggle.dataset.label;
      } else void play();
    };
    mobile.addEventListener('change', adapt);
    reduced.addEventListener('change', adapt);
    adapt();
  }
})();
