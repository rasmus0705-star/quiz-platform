import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const questionPath = resolve(appDir, 'questions.json');
const timelinePath = resolve(appDir, 'timeline.json');
const outputPath = resolve(appDir, 'bank-stats.json');
const categories = {
  historie: 'Historie', geografi: 'Geografi', natur: 'Natur', sport: 'Sport',
  underholdning: 'Underholdning', videnskab: 'Videnskab',
  sprog_kultur: 'Sprog & kultur', mad_drikke: 'Mad & drikke', blandet: 'Blandet',
};
const countBy = (items, key, map = value => String(value)) => {
  const counts = {};
  for (const item of items) {
    const value = map(item[key]);
    counts[value] = (counts[value] ?? 0) + 1;
  }
  return counts;
};
const questions = JSON.parse(await readFile(questionPath, 'utf8'));
const timelineCards = JSON.parse(await readFile(timelinePath, 'utf8'));
const approved = questions.filter(question => question.status === 'godkendt');
const liveTimeline = timelineCards.filter(card => card.status === 'live');
const stats = {
  total: approved.length,
  byCategory: countBy(approved, 'kategori', value => categories[value] ?? value),
  byType: countBy(approved, 'type'),
  byLevel: countBy(approved, 'niveau'),
  timeline: liveTimeline.length,
  updated: new Date().toISOString().slice(0, 10),
};
await writeFile(outputPath, `${JSON.stringify(stats, null, 2)}\n`, 'utf8');
console.log(`Wrote ${outputPath}: ${stats.total} questions, ${stats.timeline} live timeline cards`);