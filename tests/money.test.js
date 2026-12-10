import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, formatAmount } from '../src/money.js';

test('parses whole numbers to minor units', () => {
  assert.equal(parseAmount('1500'), 150000);
  assert.equal(parseAmount(' 20 '), 2000);
});
test('parses thousands separators and decimals', () => {
  assert.equal(parseAmount('1,500.50'), 150050);
  assert.equal(parseAmount('19.99'), 1999);
});
test('parses Arabic-Indic digits and separators', () => {
  assert.equal(parseAmount('٢٠٠٠'), 200000);
  assert.equal(parseAmount('١٬٥٠٠٫٥'), 150050);
});
test('rejects invalid input', () => {
  for (const bad of ['', 'abc', '-5', '0', '1.234', '1.2.3']) assert.equal(parseAmount(bad), null, bad);
});
test('formats amounts with currency', () => {
  assert.equal(formatAmount(150050, 'EGP'), '1,500.50 EGP');
  assert.equal(formatAmount(150000, 'EGP'), '1,500 EGP');
  assert.equal(formatAmount(5, 'EGP'), '0.05 EGP');
});
