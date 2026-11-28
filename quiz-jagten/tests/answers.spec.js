const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('correct MC and true/false answers are spread across positions', async () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/answer-options.js'), 'utf8'), context);
  const { forQuestion } = context.window.QJAnswerOptions;
  let seed = 1029384756;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const mc = { type: 'mc', korrekt: 'Correct answer', forkerte: ['Wrong A', 'Wrong B', 'Wrong C'] };
  const mcCounts = [0, 0, 0, 0];
  for (let index = 0; index < 1200; index++) {
    const result = forQuestion(mc, 'da', random);
    expect(result.options[result.correct]).toBe(mc.korrekt);
    expect(result.order.map(position => [mc.korrekt, ...mc.forkerte][position])).toEqual(result.options);
    mcCounts[result.correct]++;
  }
  expect(mcCounts.every(count => count >= 240 && count <= 360)).toBe(true);

  for (const [language, correct, wrong] of [['da', 'Sandt', 'Falsk'], ['en', 'True', 'False']]) {
    const question = { type: 'sandt_falsk', korrekt: correct };
    const counts = [0, 0];
    for (let index = 0; index < 800; index++) {
      const result = forQuestion(question, language, random);
      expect(result.options[result.correct]).toBe(correct);
      expect(result.order.map(position => [correct, wrong][position])).toEqual(result.options);
      counts[result.correct]++;
    }
    expect(counts.every(count => count >= 320 && count <= 480)).toBe(true);
  }
});
