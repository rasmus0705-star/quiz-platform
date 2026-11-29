(function (root) {
  'use strict';

  const durations = new Set([20, 45, 90]);
  const games = new Set(['quiz', 'timeline']);

  function create(durationMinutes, selectedGames) {
    const duration = Number(durationMinutes);
    const choices = [...new Set((Array.isArray(selectedGames) ? selectedGames : []).filter(game => games.has(game)))];
    if (!durations.has(duration)) throw new Error('Choose a supported game-night duration.');
    if (!choices.length) throw new Error('Choose at least one game.');
    return { durationMinutes: duration, games: choices, startedAt: null, completedGames: 0, continueAfterPlan: false };
  }

  function start(plan, now = Date.now()) {
    if (!plan || !Number.isFinite(Number(now))) return plan;
    const savedStart = plan.startedAt == null ? NaN : Number(plan.startedAt);
    return { ...plan, startedAt: Number.isFinite(savedStart) ? savedStart : Number(now) };
  }

  function progress(plan, now = Date.now()) {
    const durationMs = Math.max(0, Number(plan?.durationMinutes) || 0) * 60_000;
    const startedAt = plan?.startedAt == null ? NaN : Number(plan.startedAt);
    const elapsedMs = Number.isFinite(startedAt) ? Math.max(0, Number(now) - startedAt) : 0;
    return {
      elapsedMs,
      remainingMs: Math.max(0, durationMs - elapsedMs),
      percent: durationMs ? Math.min(100, Math.round(elapsedMs / durationMs * 100)) : 0,
      isOver: durationMs > 0 && elapsedMs >= durationMs,
    };
  }

  function nextGame(plan, currentGame) {
    const choices = Array.isArray(plan?.games) ? plan.games.filter(game => games.has(game)) : [];
    if (!choices.length) return null;
    if (choices.length === 1) return choices[0];
    const currentIndex = choices.indexOf(currentGame);
    return choices[(currentIndex + 1 + choices.length) % choices.length];
  }

  function complete(plan) {
    if (!plan) return plan;
    return { ...plan, completedGames: Math.max(0, Number(plan.completedGames) || 0) + 1 };
  }

  root.QJGameNightPlan = Object.freeze({ create, start, progress, nextGame, complete });
})(window);
