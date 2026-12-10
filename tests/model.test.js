import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultCategories, newId, validateExpense } from '../src/model.js';

const ids = ['family', 'groceries', 'transport'];
const base = { id: 'x', date: '2026-12-10', amount: 2000, type: 'cash', note: '', lines: [{ categoryId: 'family', amount: 2000 }] };
const bad = (patch) => validateExpense({ ...base, ...patch }, ids);

test('starter categories are the 14 Arabic ones with stable ids', () => {
  const cats = defaultCategories();
  assert.deepEqual(cats.map((c) => c.name), [
    'العائلة', 'البقالة', 'المواصلات', 'الفواتير', 'الأدوية', 'أكل بره', 'التسوق', 'أخرى',
    'تمارين', 'هدايا', 'طوارئ', 'جمعيات', 'أقساط شهرية', 'اشتراكات شهرية']);
  assert.deepEqual(cats.map((c) => c.id), [
    'family', 'groceries', 'transport', 'bills', 'medicine', 'eating-out', 'shopping', 'other',
    'workout', 'gifts', 'emergency', 'gam3eya', 'installments', 'subscriptions']);
});
test('newId returns distinct strings', () => {
  assert.notEqual(newId(), newId());
});
test('accepts single-line expense', () => assert.equal(bad({}).ok, true));
test('accepts split that sums to the total', () => {
  assert.equal(bad({ lines: [
    { categoryId: 'family', amount: 1500 }, { categoryId: 'groceries', amount: 300 }, { categoryId: 'transport', amount: 200 }] }).ok, true);
});
test('rejects split whose lines do not sum to total', () => {
  assert.equal(bad({ lines: [
    { categoryId: 'family', amount: 1500 }, { categoryId: 'groceries', amount: 300 }, { categoryId: 'transport', amount: 100 }] }).ok, false);
});
test('rejects zero, negative and non-integer lines', () => {
  assert.equal(bad({ amount: 2000, lines: [{ categoryId: 'family', amount: 2000 }, { categoryId: 'groceries', amount: 0 }] }).ok, false);
  assert.equal(bad({ amount: 1000, lines: [{ categoryId: 'family', amount: 2000 }, { categoryId: 'groceries', amount: -1000 }] }).ok, false);
  assert.equal(bad({ amount: 1.5, lines: [{ categoryId: 'family', amount: 1.5 }] }).ok, false);
});
test('rejects empty lines and unknown category', () => {
  assert.equal(bad({ lines: [] }).ok, false);
  assert.equal(bad({ lines: [{ categoryId: 'nope', amount: 2000 }] }).ok, false);
});
test('rejects invalid dates and types', () => {
  assert.equal(bad({ date: '2026-02-30' }).ok, false);
  assert.equal(bad({ date: '12/10/2026' }).ok, false);
  assert.equal(bad({ type: 'wire' }).ok, false);
});
