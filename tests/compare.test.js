import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryChanges } from '../src/compare.js';

const dec = { start: '2026-12-01', end: '2026-12-31' };
const ex = (date, categoryId, amount) => ({ id: date + categoryId, date, type: 'cash', note: '', amount, lines: [{ categoryId, amount }] });
const data = [
  ex('2026-11-05', 'family', 100000), ex('2026-11-20', 'family', 500000), ex('2026-12-03', 'family', 112000),
  ex('2026-11-02', 'groceries', 80000), ex('2026-12-04', 'groceries', 73600),
  ex('2026-12-05', 'transport', 50000),
  ex('2026-11-03', 'bills', 10000), ex('2026-12-03', 'bills', 10000),
  ex('2026-11-04', 'medicine', 20000),
];

test('mid-cycle compares against the same number of days of the previous cycle', () => {
  const r = categoryChanges(data, dec, 1, '2026-12-10');
  assert.deepEqual(r.family, { kind: 'up', pct: 12 });
  assert.deepEqual(r.groceries, { kind: 'down', pct: 8 });
  assert.deepEqual(r.transport, { kind: 'new', pct: 0 });
  assert.deepEqual(r.bills, { kind: 'same', pct: 0 });
  assert.deepEqual(r.medicine, { kind: 'down', pct: 100 });
  assert.equal(r.shopping, undefined);
});
test('a finished cycle compares against the whole previous cycle', () => {
  assert.deepEqual(categoryChanges(data, dec, 1, '2027-01-15').family, { kind: 'down', pct: 81 });
});
test('a future cycle has no comparison', () => {
  assert.deepEqual(categoryChanges(data, dec, 1, '2026-11-20'), {});
});
