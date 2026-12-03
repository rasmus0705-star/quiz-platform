import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [questions, timeline] = await Promise.all([
  readFile(resolve(root, 'questions.json'), 'utf8').then(JSON.parse),
  readFile(resolve(root, 'timeline.json'), 'utf8').then(JSON.parse),
]);

const safeUrl = value => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
};
const output = { sources: {
  psch: { name: 'psch.dk - Trivia Quizdatabase', text: 'Spørgsmål er hentet fra psch.dk - Trivia Quizdatabase', url: 'https://psch.dk/?v=quiz', license: null, licenseUrl: null },
  trivia: { name: 'The Trivia API', text: 'Nogle spørgsmål er oversat og bearbejdet fra The Trivia API under CC BY-NC 4.0.', url: 'https://the-trivia-api.com/', license: 'CC BY-NC 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/' },
}, byId: {}, timeline: {} };

for (const question of questions) {
  const source = question.kilde;
  if (!source || typeof source.navn !== 'string') continue;
  if (source.navn === 'psch.dk - Trivia Quizdatabase') output.byId[question.id] = 'psch';
  else if (source.navn === 'The Trivia API') output.byId[question.id] = 'trivia';
}

for (const card of timeline) {
  const url = safeUrl(card.source_url);
  if (!url) continue;
  output.timeline[card.id] = { name: new URL(url).hostname.replace(/^www\./, ''), text: `Kilde: ${new URL(url).hostname.replace(/^www\./, '')}`, url, license: null, licenseUrl: null };
}

const target = resolve(root, 'bank-attribution.json');
if (process.argv.includes('--stdout')) console.log(JSON.stringify(output));
else {
  await writeFile(target, `${JSON.stringify(output)}\n`, 'utf8');
  console.log(`Wrote ${target}: ${Object.keys(output.byId).length + Object.keys(output.timeline).length} source entries`);
}
