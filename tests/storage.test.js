import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/storage.js';

const memory = (initial = null) => {
  const b = { value: initial, corrupt: null, fail: false,
    get: () => b.value, set(v) { if (b.fail) throw new Error('quota'); b.value = v; },
    setCorrupt(v) { b.corrupt = v; } };
  return b;
};
const entry = (over = {}) => ({ id: 'e1', date: '2026-12-10', amount: 2000, type: 'cash', note: '',
  lines: [{ categoryId: 'family', amount: 2000 }], ...over });

test('empty backend yields default state', () => {
  const s = createStore(memory()).getState();
  assert.equal(s.categories.length, 14);
  assert.deepEqual(s.settings, { startDay: 1, currency: 'ج.م', mode: 'cycle' });
  assert.deepEqual(s.expenses, []);
});
test('update persists and a new store reads it back', () => {
  const b = memory();
  createStore(b).update((d) => { d.expenses.push(entry()); });
  assert.equal(createStore(b).getState().expenses.length, 1);
});
test('a failing write throws and leaves in-memory state unchanged', () => {
  const b = memory(); const store = createStore(b); b.fail = true;
  assert.throws(() => store.update((d) => { d.expenses.push(entry()); }));
  assert.equal(store.getState().expenses.length, 0);
});
test('corrupt stored text is preserved aside and defaults are used', () => {
  const b = memory('not json');
  assert.equal(createStore(b).getState().expenses.length, 0);
  assert.equal(b.corrupt, 'not json');
});
test('export then import round-trips', () => {
  const a = createStore(memory()); a.update((d) => { d.expenses.push(entry()); });
  const b = createStore(memory());
  assert.deepEqual(b.importJson(a.exportJson()), { ok: true });
  assert.deepEqual(b.getState(), a.getState());
});
test('bad imports are rejected and leave data intact', () => {
  const store = createStore(memory()); store.update((d) => { d.expenses.push(entry()); });
  const before = JSON.stringify(store.getState());
  const badExpense = JSON.parse(store.exportJson()); badExpense.expenses[0].amount = 1;
  for (const text of ['not json', '{"a":1}', JSON.stringify(badExpense)]) {
    assert.equal(store.importJson(text).ok, false, text);
    assert.equal(JSON.stringify(store.getState()), before);
  }
});
test('deleteCategory refuses used categories and removes unused ones', () => {
  const store = createStore(memory()); store.update((d) => { d.expenses.push(entry()); });
  assert.equal(store.deleteCategory('family').ok, false);
  assert.equal(store.deleteCategory('shopping').ok, true);
  assert.equal(store.getState().categories.some((c) => c.id === 'shopping'), false);
});

test('localStorageBackend.get returns null instead of throwing when storage is blocked', async () => {
  const { localStorageBackend } = await import('../src/storage.js');
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  try {
    assert.equal(localStorageBackend().get(), null);
  } finally { delete globalThis.localStorage; }
});

const oldState = () => JSON.stringify({
  version: 1,
  categories: [{ id: 'family', name: 'Family' }, { id: 'groceries', name: 'Groceries' }, { id: 'eating-out', name: 'Eating out' }, { id: 'custom', name: 'My own' }],
  expenses: [entry()],
  settings: { startDay: 1, currency: 'EGP', mode: 'cycle' },
});
const dec = { start: '2026-12-01', end: '2026-12-31' };

test('fresh store has 14 categories, empty salaries and the Arabic currency label', () => {
  const s = createStore(memory()).getState();
  assert.equal(s.categories.length, 14);
  assert.deepEqual(s.salaries, {});
  assert.equal(s.settings.currency, 'ج.م');
});
test('old stored data is migrated without losing entries', () => {
  const s = createStore(memory(oldState())).getState();
  assert.equal(s.expenses.length, 1);
  assert.equal(s.settings.currency, 'ج.م');
  assert.deepEqual(s.salaries, {});
  assert.equal(s.categories.find((c) => c.id === 'family').name, 'العائلة');
  assert.equal(s.categories.find((c) => c.id === 'eating-out').name, 'أكل بره');
  assert.equal(s.categories.find((c) => c.id === 'custom').name, 'My own');
  for (const id of ['workout', 'gifts', 'emergency', 'gam3eya', 'installments', 'subscriptions', 'bills'])
    assert.ok(s.categories.some((c) => c.id === id), id);
});
test('an old backup without salaries imports', () => {
  const store = createStore(memory());
  assert.deepEqual(store.importJson(oldState()), { ok: true });
  assert.equal(store.getState().expenses.length, 1);
});
test('setSalary stores a salary for the cycle, replaces it, and clears it', async () => {
  const { salaryFor } = await import('../src/budget.js');
  const store = createStore(memory());
  store.setSalary(dec, 1000000);
  assert.equal(salaryFor(store.getState().salaries, dec), 1000000);
  store.update((d) => { delete d.salaries['2026-12-01']; d.salaries['2026-12-15'] = 900000; });
  store.setSalary(dec, 1100000);
  assert.deepEqual(store.getState().salaries, { '2026-12-01': 1100000 });
  store.setSalary(dec, null);
  assert.deepEqual(store.getState().salaries, {});
});
test('imports with an invalid salary are rejected and leave data intact', () => {
  const store = createStore(memory()); store.setSalary(dec, 1000000);
  const before = JSON.stringify(store.getState());
  const bad = JSON.parse(store.exportJson()); bad.salaries['2026-12-01'] = -5;
  assert.equal(store.importJson(JSON.stringify(bad)).ok, false);
  assert.equal(JSON.stringify(store.getState()), before);
});
