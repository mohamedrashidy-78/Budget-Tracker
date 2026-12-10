import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percent, budgetStatus, salaryFor } from '../src/budget.js';

const dec = { start: '2026-12-01', end: '2026-12-31' };

test('percent rounds to one decimal and tolerates a zero whole', () => {
  assert.equal(percent(2000, 10000), 20);
  assert.equal(percent(1750, 10000), 17.5);
  assert.equal(percent(5, 0), 0);
});
test('budgetStatus mid-cycle', () => {
  assert.deepEqual(budgetStatus({ salary: 1200000, spent: 780000, period: dec, today: '2026-12-10' }),
    { spentPct: 65, remaining: 420000, over: false, daysLeft: 22, perDay: 19090 });
});
test('last day of the cycle has one day left', () => {
  const r = budgetStatus({ salary: 1200000, spent: 780000, period: dec, today: '2026-12-31' });
  assert.equal(r.daysLeft, 1);
  assert.equal(r.perDay, 420000);
});
test('finished cycle has no days left and no per-day figure', () => {
  const r = budgetStatus({ salary: 1200000, spent: 780000, period: dec, today: '2027-01-05' });
  assert.equal(r.daysLeft, 0);
  assert.equal(r.perDay, null);
});
test('future cycle counts its whole length', () => {
  assert.equal(budgetStatus({ salary: 1, spent: 0, period: dec, today: '2026-11-01' }).daysLeft, 31);
});
test('overspending is flagged and has no per-day figure', () => {
  const r = budgetStatus({ salary: 1200000, spent: 1300000, period: dec, today: '2026-12-10' });
  assert.deepEqual([r.over, r.remaining, r.perDay], [true, -100000, null]);
});
test('salaryFor finds the entry inside the period whatever its key', () => {
  assert.equal(salaryFor({ '2026-12-01': 1000000 }, dec), 1000000);
  assert.equal(salaryFor({ '2026-11-25': 900000 }, { start: '2026-11-25', end: '2026-12-24' }), 900000);
  assert.equal(salaryFor({ '2026-11-01': 900000 }, dec), null);
  assert.equal(salaryFor({}, dec), null);
});
