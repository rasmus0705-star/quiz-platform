import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const bank = JSON.parse(await read('questions.json'));
assert.ok(bank.length > 0, 'Danish question bank must not be empty');
const ids = new Set();
const errors = [];
let missingExplanations = 0;
const lowercaseAnswers = [];
for (const [index, q] of bank.entries()) {
  const label = `questions.json[${index}]`;
  if (!/^[a-z]{3}-\d{4}$/.test(q.id ?? '')) errors.push(`${label}: invalid id ${q.id}`);
  if (ids.has(q.id)) errors.push(`${label}: duplicate id ${q.id}`);
  ids.add(q.id);
  for (const field of ['kategori', 'niveau', 'status', 'type', 'spoergsmaal', 'korrekt', 'forkerte', 'forklaring']) {
    if (!(field in q)) errors.push(`${label}: missing field ${field}`);
  }
  if (typeof q.spoergsmaal !== 'string' || !q.spoergsmaal.trim()) errors.push(`${label}: empty question`);
  if (typeof q.korrekt !== 'string' || !q.korrekt.trim()) errors.push(`${label}: empty answer`);
  if (typeof q.korrekt === 'string' && /^[a-zæøå]/u.test(q.korrekt.trim())) lowercaseAnswers.push(`${q.id}: ${q.korrekt.trim()}`);
  if (!Array.isArray(q.forkerte)) errors.push(`${label}: wrong answers must be an array`);
  if (q.type === 'mc' && (q.forkerte?.length !== 3 || new Set([q.korrekt, ...q.forkerte]).size !== 4)) errors.push(`${label}: MC question needs four distinct answers`);
  if (typeof q.forklaring !== 'string' || !q.forklaring.trim()) missingExplanations++;
}
assert.deepEqual(errors, [], errors.slice(0, 20).join('\n'));

const englishText = await read('questions.en.json').catch(() => null);
if (englishText) {
  const english = JSON.parse(englishText);
  assert.deepEqual(english.map(q => q.id), bank.map(q => q.id), 'English bank must preserve Danish IDs and order');
  for (const [index, q] of english.entries()) {
    for (const field of ['kategori', 'niveau', 'status', 'type']) assert.equal(q[field], bank[index][field], `questions.en.json[${index}].${field} must preserve metadata`);
    for (const field of ['spoergsmaal', 'korrekt', 'forklaring']) assert.equal(typeof q[field], 'string', `questions.en.json[${index}].${field} must be text`);
    assert.equal(q.forkerte?.length, bank[index].forkerte.length, `questions.en.json[${index}] must preserve answer count`);
  }
} else {
  console.warn('English bank is absent; the app will use Danish only.');
}

const timelineText = await read('timeline.json').catch(() => null);
if (timelineText) {
  const timeline = JSON.parse(timelineText);
  assert.ok(Array.isArray(timeline), 'timeline.json must contain an array');
  const timelineIds = new Set();
  const timelineEvents = new Set();
  let anchorCount = 0;
  for (const [index, card] of timeline.entries()) {
    const label = `timeline.json[${index}]`;
    assert.match(card.id ?? '', /^tl-[a-z0-9-]+$/, `${label}: invalid id`);
    assert.ok(!timelineIds.has(card.id), `${label}: duplicate id ${card.id}`);
    timelineIds.add(card.id);
    assert.ok(typeof card.event === 'string' && card.event.trim(), `${label}: event is required`);
    assert.ok(Number.isInteger(card.year) && card.year >= 1000 && card.year <= new Date().getFullYear(), `${label}: year is outside the supported range`);
    assert.ok(!new RegExp(`(^|\\D)${card.year}(?!\\d)`).test(card.event), `${label}: do not include the year in the event text`);
    const normalizedEvent = card.event.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('da').replace(/\s+/g, ' ').trim();
    assert.ok(!timelineEvents.has(normalizedEvent), `${label}: duplicate event text`);
    timelineEvents.add(normalizedEvent);
    assert.ok(card.month == null || (Number.isInteger(card.month) && card.month >= 1 && card.month <= 12), `${label}: month must be 1–12 or null`);
    assert.ok(card.day == null || (Number.isInteger(card.day) && card.day >= 1 && card.day <= 31), `${label}: day must be 1–31 or null`);
    if (card.day != null && card.month != null) assert.ok(card.day <= new Date(card.year, card.month, 0).getDate(), `${label}: date does not exist`);
    assert.ok(typeof card.category === 'string' && card.category.trim(), `${label}: category is required`);
    assert.ok(['dk', 'world'].includes(card.region), `${label}: region must be dk or world`);
    assert.ok(Number.isInteger(card.difficulty) && card.difficulty >= 1 && card.difficulty <= 4, `${label}: difficulty must be 1–4`);
    assert.equal(typeof card.is_anchor, 'boolean', `${label}: is_anchor must be boolean`);
    if (card.is_anchor) anchorCount++;
    assert.ok(typeof card.explanation === 'string', `${label}: explanation must be text`);
    assert.ok(['draft', 'review', 'live', 'retired'].includes(card.status), `${label}: invalid status`);
    if (card.status === 'live') {
      assert.ok(typeof card.source_url === 'string' && card.source_url.trim(), `${label}: live cards require a source_url`);
      let sourceProtocol = '';
      try { sourceProtocol = new URL(card.source_url).protocol; } catch {}
      assert.ok(['http:', 'https:'].includes(sourceProtocol), 'live timeline source must use HTTP or HTTPS');
    }
  }
  if (timeline.length) assert.ok(anchorCount >= 3, 'timeline.json must contain at least three anchor cards');
}

const app = await read('app.js');
for (const invariant of ['live-view-select', 'live-concept-select', "event: 'answer-ack'", 'player?.online', 'answers: revealedAnswers']) {
  assert.ok(app.includes(invariant), `Live-play invariant missing: ${invariant}`);
}
new vm.Script(app, { filename: 'quiz-jagten/app.js' });
const scoreboard = await read('scoreboard.html');
const scripts = [...scoreboard.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(scripts.length, 'scoreboard.html must include its canvas script');
for (const [index, match] of scripts.entries()) new vm.Script(match[1], { filename: `scoreboard.html inline script ${index + 1}` });

if (missingExplanations) console.warn(`${missingExplanations} Danish questions have an empty explanation; review before using explanation-heavy formats.`);
if (lowercaseAnswers.length) console.warn(`${lowercaseAnswers.length} Danish answers start with a lowercase letter; review these (math variables and branded spellings may be intentional): ${lowercaseAnswers.join(' | ')}`);
console.log(`Project checks passed: ${bank.length} Danish questions, ${ids.size} unique IDs, app and scoreboard syntax valid.`);
