const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadCore() {
  const context = {};
  context.globalThis = context;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/timeline-core.js'), 'utf8'), context);
  return context.QJTimelineCore;
}

test('correct gaps include the first and last spaces, empty timelines and both sides of a same-year card', async () => {
  const { correctGaps } = loadCore();
  const timeline = [{ year: 1800 }, { year: 1900 }, { year: 2000 }];
  expect(correctGaps(1700, timeline)).toEqual([0]);
  expect(correctGaps(2100, timeline)).toEqual([3]);
  expect(correctGaps(1900, timeline)).toEqual([1, 2]);
  expect(correctGaps(1800, timeline)).toEqual([0, 1]);
  expect(correctGaps(2020, [])).toEqual([0]);
  expect(correctGaps(1900, [{ year: 2000 }, { year: 1800 }])).toEqual([]);
});

test('timeline scoring combines placement and year accuracy and gives no points for no answer', async () => {
  const { scoreAnswer } = loadCore();
  const card = { year: 1900 }, timeline = [{ year: 1800 }, { year: 2000 }];
  expect(scoreAnswer({ gap: 1, year: 1900 }, card, timeline)).toMatchObject({ answered: true, correctGap: true, yearError: 0, gapPoints: 500, yearPoints: 500, points: 1000 });
  expect(scoreAnswer({ gap: 0, year: 1902 }, card, timeline)).toMatchObject({ correctGap: false, yearError: 2, gapPoints: 0, yearPoints: 300, points: 300 });
  expect(scoreAnswer({ gap: 1, year: 1905 }, card, timeline)).toMatchObject({ correctGap: true, yearError: 5, gapPoints: 500, yearPoints: 100, points: 600 });
  expect(scoreAnswer({ gap: 1, year: 1910 }, card, timeline)).toMatchObject({ correctGap: true, yearError: 10, gapPoints: 500, yearPoints: 0, points: 500 });
  expect(scoreAnswer(null, card, timeline)).toMatchObject({ answered: false, points: 0, gapPoints: 0, yearPoints: 0 });
});

test('card selection skips drafts and recent games, mixes categories and regions, and caps each decade at two', async () => {
  const { pickCards } = loadCore();
  let seed = 918273645;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pool = Array.from({ length: 15 }, (_, index) => ({ id: `card-${index}`, year: 1800 + index * 10, category: `category-${index % 4}`, region: index % 2 ? 'world' : 'dk', status: 'live' }));
  pool.push({ id: 'draft-card', year: 2030, category: 'draft', region: 'dk', status: 'draft' });
  const selected = pickCards(pool, 10, { recentGames: [['card-12'], ['card-13'], ['card-14']], random });
  expect(selected).toHaveLength(10);
  expect(selected.every(card => card.status === 'live' && !['card-12','card-13','card-14'].includes(card.id))).toBe(true);
  const decadeCounts = new Map();
  for (const card of selected) decadeCounts.set(Math.floor(card.year / 10), (decadeCounts.get(Math.floor(card.year / 10)) || 0) + 1);
  expect([...decadeCounts.values()].every(count => count <= 2)).toBe(true);
  expect(new Set(selected.map(card => card.region)).size).toBe(2);
  expect(new Set(selected.map(card => card.category)).size).toBeGreaterThan(1);

  const sameDecade = [{ ...pool[0] }, { ...pool[0], id: 'extra-1', year: 1801 }, { ...pool[0], id: 'extra-2', year: 1802 }];
  expect(pickCards(sameDecade, 5, { random })).toHaveLength(2);
});

test('anchor selection varies across a broad set and prefers a pre-1900 start card', async () => {
  const { pickAnchors } = loadCore();
  const pool = [
    { id: 'draft', year: 1000, is_anchor: true, status: 'draft' },
    { id: 'a', year: 1800, is_anchor: true, status: 'live' },
    { id: 'b', year: 1900, is_anchor: true, status: 'live' },
    { id: 'c', year: 1950, is_anchor: true, status: 'live' },
    { id: 'd', year: 2000, is_anchor: true, status: 'live' },
    { id: 'e', year: 2010, is_anchor: true, status: 'live' },
    { id: 'f', year: 2020, is_anchor: true, status: 'live' },
  ];
  const first = pickAnchors(pool, { random: () => 0 });
  const last = pickAnchors(pool, { random: () => 0.99 });
  expect(first).toHaveLength(3);
  expect(first[0].year).toBeLessThan(1900);
  expect(first[2].year - first[0].year).toBeGreaterThanOrEqual(25);
  expect(last.map(card => card.id)).not.toEqual(first.map(card => card.id));
  const freshPool = [...pool, { id: 'g', year: 1750, is_anchor: true, status: 'live' }];
  const afterRecent = pickAnchors(freshPool, { random: () => 0, recentGames: first.map(card => card.id) });
  expect(afterRecent.every(card => !first.some(previous => previous.id === card.id))).toBe(true);
  expect(pickAnchors([{ ...pool[1] }, { ...pool[2] }, { ...pool[3] }], { random: () => 0 })).toHaveLength(3);
  expect(pickAnchors([{ id: 'draft', year: 1000, is_anchor: true, status: 'draft' }])).toEqual([]);
});

test('recent card ids are avoided when enough fresh live cards remain, but remain available as fallback', async () => {
  const { pickCards } = loadCore();
  const pool = Array.from({ length: 14 }, (_, index) => ({ id: `c${index}`, year: 1800 + index * 20, status: 'live', category: `k${index}`, region: `r${index}` }));
  const fresh = pickCards(pool, 10, { recentGames: pool.slice(0, 4).map(card => card.id), random: () => 0.45 });
  expect(fresh).toHaveLength(10);
  expect(fresh.some(card => card.id === 'c0' || card.id === 'c1' || card.id === 'c2' || card.id === 'c3')).toBe(false);
  const fallback = pickCards(pool.slice(0, 10), 10, { recentGames: pool.slice(0, 30).map(card => card.id), random: () => 0.45 });
  expect(fallback).toHaveLength(10);
});

test('timeline ranking uses points, then cumulative year error, then cumulative response time', () => {
  const { rankPlayers } = loadCore();
  const players = {
    slow: { name: 'Slow', score: 1000 },
    year: { name: 'Year', score: 1000 },
    points: { name: 'Points', score: 1100 },
    fast: { name: 'Fast', score: 1000 },
  };
  const stats = {
    slow: { yearError: 2, responseMs: 900 },
    year: { yearError: 1, responseMs: 1200 },
    points: { yearError: 50, responseMs: 20000 },
    fast: { yearError: 1, responseMs: 800 },
  };
  expect(rankPlayers(players, stats).map(player => player.id)).toEqual(['points', 'fast', 'year', 'slow']);
});
