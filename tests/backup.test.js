import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldShowBackupBanner, snoozeUntil, readBackupInfo, markBackup, snoozeBanner } from '../src/backup.js';

const due = { today: '2026-12-10', lastBackup: null, snoozedUntil: null, hasEntries: true };

test('no entries means no banner', () => {
  assert.equal(shouldShowBackupBanner({ ...due, hasEntries: false }), false);
});
test('never backed up with entries shows the banner', () => {
  assert.equal(shouldShowBackupBanner(due), true);
});
test('exactly 14 days is fine, 15 days is due', () => {
  assert.equal(shouldShowBackupBanner({ ...due, lastBackup: '2026-11-26' }), false);
  assert.equal(shouldShowBackupBanner({ ...due, lastBackup: '2026-11-25' }), true);
});
test('snooze hides the banner for 3 days then it returns', () => {
  assert.equal(snoozeUntil('2026-12-10'), '2026-12-13');
  assert.equal(shouldShowBackupBanner({ ...due, today: '2026-12-12', snoozedUntil: '2026-12-13' }), false);
  assert.equal(shouldShowBackupBanner({ ...due, today: '2026-12-13', snoozedUntil: '2026-12-13' }), true);
});
test('blocked localStorage never throws', () => {
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  try {
    assert.deepEqual(readBackupInfo(), { lastBackup: null, snoozedUntil: null });
    assert.doesNotThrow(() => markBackup('2026-12-10'));
    assert.doesNotThrow(() => snoozeBanner('2026-12-10'));
  } finally { delete globalThis.localStorage; }
});
test('markBackup and snoozeBanner persist', () => {
  const mem = {};
  globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  try {
    markBackup('2026-12-10'); snoozeBanner('2026-12-10');
    assert.deepEqual(readBackupInfo(), { lastBackup: '2026-12-10', snoozedUntil: '2026-12-13' });
  } finally { delete globalThis.localStorage; }
});
