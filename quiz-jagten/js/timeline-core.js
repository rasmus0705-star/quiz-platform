'use strict';

((root) => {
  function correctGaps(year, timeline) {
    if (!Number.isInteger(year) || !Array.isArray(timeline)) return [];
    if (timeline.some((card, index) => !Number.isInteger(card?.year) || (index > 0 && timeline[index - 1].year > card.year))) return [];
    const gaps = [];
    for (let gap = 0; gap <= timeline.length; gap++) {
      const left = gap === 0 ? -Infinity : Number(timeline[gap - 1]?.year);
      const right = gap === timeline.length ? Infinity : Number(timeline[gap]?.year);
      if (year >= left && year <= right) gaps.push(gap);
    }
    return gaps;
  }

  function scoreAnswer(answer, card, timeline) {
    const unanswered = !answer || !Number.isInteger(answer.gap) || !Number.isInteger(answer.year)
      || answer.gap < 0 || answer.gap > (Array.isArray(timeline) ? timeline.length : 0);
    if (unanswered || !card || !Number.isInteger(card.year)) {
      return { answered: false, correctGap: false, correctGaps: [], yearError: null, gapPoints: 0, yearPoints: 0, points: 0 };
    }
    const correctGapsForCard = correctGaps(card.year, timeline);
    const correctGap = correctGapsForCard.includes(answer.gap);
    const yearError = Math.abs(answer.year - card.year);
    const gapPoints = correctGap ? 500 : 0;
    const yearPoints = yearError === 0 ? 500 : yearError <= 2 ? 300 : yearError <= 5 ? 100 : 0;
    return { answered: true, correctGap, correctGaps: correctGapsForCard, yearError, gapPoints, yearPoints, points: Math.round((gapPoints + yearPoints) / 10) * 10 };
  }

  function shuffle(items, random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const target = Math.floor(random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function recentIds(recentGames) {
    return new Set((Array.isArray(recentGames) ? recentGames : []).flatMap(game => {
      if (typeof game === 'string') return [game];
      if (Array.isArray(game)) return game.map(item => typeof item === 'string' ? item : item?.id).filter(Boolean);
      if (Array.isArray(game?.ids)) return game.ids;
      return [];
    }));
  }

  function pickCards(pool, count, { recentGames = [], random = Math.random } = {}) {
    if (!Array.isArray(pool) || !Number.isInteger(count) || count <= 0 || typeof random !== 'function') return [];
    const usedRecently = recentIds(recentGames);
    const candidates = pool.filter(card => card?.status === 'live');
    const fresh = candidates.filter(card => !usedRecently.has(card.id));
    const prioritized = shuffle(fresh.length >= count ? fresh : candidates, random);
    const ordered = prioritized;
    const selected = [], decadeCounts = new Map(), categoryCounts = new Map(), regionCounts = new Map();
    while (selected.length < count) {
      const eligible = ordered.filter(card => !selected.includes(card) && (decadeCounts.get(Math.floor(card.year / 10)) || 0) < 2);
      if (!eligible.length) break;
      let chosen = eligible[0], bestScore = -Infinity;
      for (const card of eligible) {
        const decade = Math.floor(card.year / 10);
        const category = card.category || '';
        const region = card.region || '';
        const diversity = -(categoryCounts.get(category) || 0) - 1.5 * (regionCounts.get(region) || 0) - 0.25 * (decadeCounts.get(decade) || 0);
        const tieBreaker = random();
        const score = diversity + tieBreaker;
        if (score > bestScore) { bestScore = score; chosen = card; }
      }
      selected.push(chosen);
      const decade = Math.floor(chosen.year / 10);
      decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
      categoryCounts.set(chosen.category || '', (categoryCounts.get(chosen.category || '') || 0) + 1);
      regionCounts.set(chosen.region || '', (regionCounts.get(chosen.region || '') || 0) + 1);
    }
    return selected;
  }

  function pickAnchors(pool, { random = Math.random, recentGames = [] } = {}) {
    if (!Array.isArray(pool) || typeof random !== 'function') return [];
    const live = pool.filter(card => card?.status === 'live' && Number.isInteger(card.year));
    const marked = live.filter(card => card.is_anchor);
    const candidates = (marked.length >= 6 ? marked : live).sort((a, b) => a.year - b.year);
    if (candidates.length < 3) return [];
    const triples = [];
    for (let a = 0; a < candidates.length - 2; a++) {
      for (let b = a + 1; b < candidates.length - 1; b++) {
        for (let c = b + 1; c < candidates.length; c++) {
          const triple = [candidates[a], candidates[b], candidates[c]];
          if (triple[2].year - triple[0].year >= 25) triples.push(triple);
        }
      }
    }
    if (!triples.length) return [];
    const withPre1900 = triples.filter(triple => triple.some(card => card.year < 1900));
    const choices = withPre1900.length ? withPre1900 : triples;
    const recent = recentIds(recentGames);
    const freshChoices = choices.filter(triple => triple.every(card => !recent.has(card.id)));
    const prioritized = freshChoices.length ? freshChoices : choices;
    return prioritized[Math.min(prioritized.length - 1, Math.floor(random() * prioritized.length))];
  }

  function rankPlayers(players, stats = {}) {
    return Object.entries(players || {}).map(([id, player]) => ({
      id, name: player.name, score: Number(player.score) || 0,
      yearError: Number(stats[id]?.yearError) || 0,
      responseMs: Number(stats[id]?.responseMs) || 0,
    })).sort((a, b) => b.score - a.score || a.yearError - b.yearError || a.responseMs - b.responseMs);
  }

  root.QJTimelineCore = { correctGaps, scoreAnswer, pickCards, pickAnchors, rankPlayers };
})(globalThis);
