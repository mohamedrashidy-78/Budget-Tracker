import { addDays, daysBetween } from './period.js';

const BACKUP_AFTER_DAYS = 14;
const SNOOZE_DAYS = 3;
const LAST_KEY = 'budget.lastBackup';
const SNOOZE_KEY = 'budget.backupSnooze';

export const snoozeUntil = (today) => addDays(today, SNOOZE_DAYS);

export function shouldShowBackupBanner({ today, lastBackup, snoozedUntil, hasEntries }) {
  if (!hasEntries) return false;
  if (snoozedUntil && today < snoozedUntil) return false;
  if (!lastBackup) return true;
  return daysBetween(lastBackup, today) - 1 > BACKUP_AFTER_DAYS;
}

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage blocked: ignore */ } };

export const readBackupInfo = () => ({ lastBackup: read(LAST_KEY), snoozedUntil: read(SNOOZE_KEY) });
export const markBackup = (date) => write(LAST_KEY, date);
export const snoozeBanner = (today) => write(SNOOZE_KEY, snoozeUntil(today));
