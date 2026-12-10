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
  assert.equal(s.categories.length, 8);
  assert.deepEqual(s.settings, { startDay: 1, currency: 'EGP', mode: 'cycle' });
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
