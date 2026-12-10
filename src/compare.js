import { addDays, daysBetween, shiftPeriod } from './period.js';
import { summarize } from './summary.js';

/**
 * Per-category change versus the previous cycle. Mid-cycle, compares the days elapsed so far
 * with the same number of days of the previous cycle; a finished cycle compares in full.
 */
export function categoryChanges(expenses, period, startDay, today) {
  if (today < period.start) return {};
  const prev = shiftPeriod(period, startDay, -1);
  let current = period;
  let previous = prev;
  if (today <= period.end) {
    const elapsed = daysBetween(period.start, today);
    current = { start: period.start, end: today };
    const prevEnd = addDays(prev.start, elapsed - 1);
    previous = { start: prev.start, end: prevEnd < prev.end ? prevEnd : prev.end };
  }
  const now = new Map(summarize(expenses, current).byCategory.map((d) => [d.categoryId, d.amount]));
  const before = new Map(summarize(expenses, previous).byCategory.map((d) => [d.categoryId, d.amount]));
  const out = {};
  for (const id of new Set([...now.keys(), ...before.keys()])) {
    const cur = now.get(id) ?? 0;
    const prv = before.get(id) ?? 0;
    if (prv === 0) out[id] = { kind: 'new', pct: 0 };
    else {
      const pct = Math.round((Math.abs(cur - prv) / prv) * 100);
      out[id] = { kind: cur > prv ? 'up' : cur < prv ? 'down' : 'same', pct };
    }
  }
  return out;
}
