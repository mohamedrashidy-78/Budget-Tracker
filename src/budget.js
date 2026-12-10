import { daysBetween } from './period.js';

/** part/whole as a percentage with one decimal; 0 when whole is 0. */
export function percent(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

export function budgetStatus({ salary, spent, period, today }) {
  const remaining = salary - spent;
  let daysLeft;
  if (today > period.end) daysLeft = 0;
  else if (today < period.start) daysLeft = daysBetween(period.start, period.end);
  else daysLeft = daysBetween(today, period.end);
  const perDay = remaining > 0 && daysLeft > 0 ? Math.floor(remaining / daysLeft) : null;
  return { spentPct: percent(spent, salary), remaining, over: remaining < 0, daysLeft, perDay };
}

/** The salary saved for this cycle: whichever entry's key lies inside the period. */
export function salaryFor(salaries, period) {
  const key = Object.keys(salaries ?? {}).find((k) => k >= period.start && k <= period.end);
  return key === undefined ? null : salaries[key];
}
