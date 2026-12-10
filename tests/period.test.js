import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodFor, shiftPeriod, addDays, daysBetween } from '../src/period.js';

const p = (start, end) => ({ start, end });

test('start day 1 is the calendar month', () => {
  assert.deepEqual(periodFor('2026-12-10', 1), p('2026-12-01', '2026-12-31'));
});
test('cycle starting on the 25th, before and on the start day', () => {
  assert.deepEqual(periodFor('2026-12-10', 25), p('2026-11-25', '2026-12-24'));
  assert.deepEqual(periodFor('2026-12-25', 25), p('2026-12-25', '2027-01-24'));
});
test('start day 31 clamps in February', () => {
  assert.deepEqual(periodFor('2027-02-15', 31), p('2027-01-31', '2027-02-27'));
  assert.deepEqual(periodFor('2027-02-28', 31), p('2027-02-28', '2027-03-30'));
});
test('shiftPeriod moves back and forward across the year boundary', () => {
  const cur = p('2026-12-25', '2027-01-24');
  assert.deepEqual(shiftPeriod(cur, 25, -1), p('2026-11-25', '2026-12-24'));
  assert.deepEqual(shiftPeriod(cur, 25, 1), p('2027-01-25', '2027-02-24'));
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
});
test('daysBetween counts both ends', () => {
  assert.equal(daysBetween('2026-12-10', '2026-12-10'), 1);
  assert.equal(daysBetween('2026-12-01', '2026-12-31'), 31);
});
