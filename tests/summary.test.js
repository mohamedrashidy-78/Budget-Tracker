import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/summary.js';

const period = { start: '2026-12-01', end: '2026-12-31' };
const ex = (date, lines) => ({ id: date + lines.length, date, type: 'cash', note: '', amount: lines.reduce((a, l) => a + l.amount, 0), lines });
const L = (categoryId, amount) => ({ categoryId, amount });

test('sums per category including split lines, sorted descending', () => {
  const r = summarize([
    ex('2026-12-05', [L('family', 150000), L('groceries', 30000), L('transport', 20000)]),
    ex('2026-12-06', [L('groceries', 50000)]),
  ], period);
  assert.equal(r.total, 250000);
  assert.deepEqual(r.byCategory, [
    { categoryId: 'family', amount: 150000 },
    { categoryId: 'groceries', amount: 80000 },
    { categoryId: 'transport', amount: 20000 },
  ]);
});
test('bounds are inclusive and outside dates are excluded', () => {
  const r = summarize([
    ex('2026-11-30', [L('bills', 100)]), ex('2026-12-01', [L('bills', 200)]),
    ex('2026-12-31', [L('bills', 400)]), ex('2027-01-01', [L('bills', 800)]),
  ], period);
  assert.equal(r.total, 600);
});
test('empty period gives zero total and no categories', () => {
  assert.deepEqual(summarize([], period), { total: 0, byCategory: [] });
});
