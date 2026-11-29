const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadTimelineLive() {
  const context = { Math };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/timeline-live.js'), 'utf8'), context);
  return context.QJTimelineLive;
}

test('TV window shows at most 13 cards and keeps the focus card centered when possible', () => {
  const { visibleWindow } = loadTimelineLive();
  const cards = Array.from({ length: 30 }, (_, index) => ({ id: `card-${index}`, year: 1600 + index * 10 }));
  const view = visibleWindow(cards, 'card-15', 13);
  expect(view.cards).toHaveLength(13);
  expect(view.cards[6].id).toBe('card-15');
  expect(view.start).toBe(9);
  expect(view.total).toBe(30);
  expect(visibleWindow(cards, 'card-0', 13).start).toBe(0);
  expect(visibleWindow(cards, 'card-29', 13).cards.at(-1).id).toBe('card-29');
});

test('TV minimap positions are clamped across the full year span', () => {
  const { rangePosition } = loadTimelineLive();
  expect(rangePosition(1800, 1700, 2000)).toBeCloseTo(1 / 3);
  expect(rangePosition(1500, 1700, 2000)).toBe(0);
  expect(rangePosition(2100, 1700, 2000)).toBe(1);
  expect(rangePosition(1800, 1700, 1700)).toBe(0);
});
