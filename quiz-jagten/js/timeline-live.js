'use strict';

(() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function visibleWindow(cards, focusId, size = 13) {
    if (!Array.isArray(cards) || !cards.length) return { cards: [], start: 0, total: 0 };
    const sorted = [...cards].sort((a, b) => a.year - b.year);
    const count = Math.max(1, Math.floor(size));
    const index = Math.max(0, sorted.findIndex(card => card.id === focusId));
    const start = clamp(index - Math.floor(count / 2), 0, Math.max(0, sorted.length - count));
    return { cards: sorted.slice(start, start + count), start, total: sorted.length };
  }

  function rangePosition(year, first, last) {
    if (![year, first, last].every(Number.isFinite) || last <= first) return 0;
    return clamp((year - first) / (last - first), 0, 1);
  }

  function animateNumber(element, target, { duration = 1100, reducedMotion = false, format = String } = {}) {
    if (!element || !Number.isFinite(target)) return Promise.resolve();
    if (reducedMotion || duration <= 0) { element.textContent = format(target); return Promise.resolve(); }
    const startValue = Number(element.dataset.value ?? element.textContent) || 0;
    const started = performance.now();
    return new Promise(resolve => {
      const frame = now => {
        const progress = clamp((now - started) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = Math.round(startValue + (target - startValue) * eased);
        element.textContent = format(value);
        element.dataset.value = String(value);
        if (progress < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  window.QJTimelineLive = { visibleWindow, rangePosition, animateNumber };
})();
