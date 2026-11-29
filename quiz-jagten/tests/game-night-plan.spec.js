const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('game-night plan validates choices, alternates games and tracks its time', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'game-night-plan.js'), 'utf8');
  const context = { window: {} };
  vm.runInNewContext(source, context);
  const planner = context.window.QJGameNightPlan;

  expect(() => planner.create(30, ['quiz'])).toThrow();
  expect(() => planner.create(20, [])).toThrow();
  const plan = planner.create(45, ['quiz', 'timeline', 'quiz']);
  expect(plan.games).toEqual(['quiz', 'timeline']);
  expect(planner.nextGame(plan, 'quiz')).toBe('timeline');
  expect(planner.nextGame(plan, 'timeline')).toBe('quiz');
  expect(planner.nextGame(planner.create(20, ['quiz']), 'quiz')).toBe('quiz');

  const started = planner.start(plan, 10_000);
  expect(planner.start(started, 99_000).startedAt).toBe(10_000);
  expect(planner.progress(started, 10_000).percent).toBe(0);
  expect(planner.progress(started, 10_000 + 22.5 * 60_000).percent).toBe(50);
  expect(planner.progress(started, 10_000 + 45 * 60_000).isOver).toBe(true);
  expect(planner.complete(started).completedGames).toBe(1);
});
