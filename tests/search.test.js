import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyFilters, activeFilterCount, normalizeArabic, filterExpenses, searchResults, quickRange } from '../src/search.js';

const L = (categoryId, amount) => ({ categoryId, amount });
const E = (id, date, type, note, lines) => ({ id, date, type, note, amount: lines.reduce((a, l) => a + l.amount, 0), lines });
const e1 = E('e1', '2026-12-02', 'cash', 'هدية أحمد', [L('gifts', 120000)]);
const e2 = E('e2', '2026-12-05', 'transfer', '', [L('groceries', 80000)]);
const e3 = E('e3', '2026-12-05', 'cash', 'سحب', [L('family', 150000), L('groceries', 30000)]);
const e4 = E('e4', '2026-12-09', 'bill', 'صيدلية', [L('emergency', 85000)]);
const e5 = E('e5', '2026-11-20', 'cash', '', [L('gifts', 50000)]);
const all = [e1, e2, e3, e4, e5];
const F = (over) => ({ ...emptyFilters(), ...over });
const ids = (list) => list.map((x) => x.id);

test('normalizeArabic is forgiving', () => {
  assert.equal(normalizeArabic('أحمد'), normalizeArabic('احمد'));
  assert.equal(normalizeArabic('صيدلية'), normalizeArabic('صيدليه'));
  assert.equal(normalizeArabic('مَدْرَسَة'), normalizeArabic('مدرسه'));
  assert.equal(normalizeArabic('ABC'), 'abc');
  assert.equal(normalizeArabic('٣'), '3');
});

test('filterExpenses by date range, including one-sided ranges', () => {
  assert.deepEqual(ids(filterExpenses(all, F({ from: '2026-12-05', to: '2026-12-09' }))), ['e2', 'e3', 'e4']);
  assert.deepEqual(ids(filterExpenses(all, F({ from: '2026-12-09' }))), ['e4']);
  assert.deepEqual(ids(filterExpenses(all, F({ to: '2026-11-30' }))), ['e5']);
});
test('filterExpenses by note, type and category (any line)', () => {
  assert.deepEqual(ids(filterExpenses(all, F({ text: 'صيدليه' }))), ['e4']);
  assert.deepEqual(ids(filterExpenses(all, F({ types: ['cash'] }))), ['e1', 'e3', 'e5']);
  assert.deepEqual(ids(filterExpenses(all, F({ categoryIds: ['groceries'] }))), ['e2', 'e3']);
});
test('filters combine with AND', () => {
  assert.deepEqual(ids(filterExpenses(all, F({ categoryIds: ['gifts'], types: ['cash'], from: '2026-12-01' }))), ['e1']);
});

test('searchResults without a category filter lists every category present', () => {
  const r = searchResults(all, F({ from: '2026-12-04', to: '2026-12-10' }));
  assert.equal(r.count, 3);
  assert.equal(r.total, 345000);
  assert.deepEqual(r.byCategory, [
    { categoryId: 'family', amount: 150000, count: 1 },
    { categoryId: 'groceries', amount: 110000, count: 2 },
    { categoryId: 'emergency', amount: 85000, count: 1 },
  ]);
  assert.deepEqual(r.entries.map((x) => x.expense.id), ['e4', 'e3', 'e2']);
});
test('searchResults with a category counts only matching lines', () => {
  const r = searchResults(all, F({ from: '2026-12-04', to: '2026-12-10', categoryIds: ['groceries'] }));
  assert.equal(r.count, 2);
  assert.equal(r.total, 110000);
  const split = r.entries.find((x) => x.expense.id === 'e3');
  assert.equal(split.matchAmount, 30000);
  assert.equal(split.expense.amount, 180000);
  assert.deepEqual(r.byCategory, [{ categoryId: 'groceries', amount: 110000, count: 2 }]);
});
test('a selected category with no matches still gets a zero row', () => {
  const r = searchResults(all, F({ from: '2026-12-04', to: '2026-12-10', categoryIds: ['groceries', 'shopping'] }));
  assert.deepEqual(r.byCategory, [
    { categoryId: 'groceries', amount: 110000, count: 2 },
    { categoryId: 'shopping', amount: 0, count: 0 },
  ]);
});
test('no matches gives an empty result', () => {
  assert.deepEqual(searchResults(all, F({ text: 'لا شيء' })), { entries: [], count: 0, total: 0, byCategory: [] });
});

test('quickRange', () => {
  assert.deepEqual(quickRange('today', '2026-12-10'), { from: '2026-12-10', to: '2026-12-10' });
  assert.deepEqual(quickRange('yesterday', '2026-12-10'), { from: '2026-12-09', to: '2026-12-09' });
  assert.deepEqual(quickRange('last7', '2026-12-10'), { from: '2026-12-04', to: '2026-12-10' });
  assert.deepEqual(quickRange('last7', '2027-01-03'), { from: '2026-12-28', to: '2027-01-03' });
  assert.equal(quickRange('cycle', '2026-12-10'), null);
});
test('activeFilterCount counts groups, not fields', () => {
  assert.equal(activeFilterCount(emptyFilters()), 0);
  assert.equal(activeFilterCount(F({ from: 'a', to: 'b', categoryIds: ['x'], text: 't', types: ['cash'] })), 4);
});
