// Integer date arithmetic on "YYYY-MM-DD" strings; never parses with new Date(string).
const pad = (n, w = 2) => String(n).padStart(w, '0');
const fmt = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
const parse = (s) => s.split('-').map(Number);
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function cycleStart(y, m, startDay) {
  return fmt(y, m, Math.min(startDay, daysInMonth(y, m)));
}
function nextMonth(y, m) { return m === 12 ? [y + 1, 1] : [y, m + 1]; }
function prevMonth(y, m) { return m === 1 ? [y - 1, 12] : [y, m - 1]; }

export function addDays(s, delta) {
  const [y, m, d] = parse(s);
  const t = new Date(Date.UTC(y, m - 1, d + delta));
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function periodFor(date, startDay) {
  const [y, m] = parse(date);
  let [sy, sm] = [y, m];
  if (date < cycleStart(y, m, startDay)) [sy, sm] = prevMonth(y, m);
  const start = cycleStart(sy, sm, startDay);
  const [ny, nm] = nextMonth(sy, sm);
  return { start, end: addDays(cycleStart(ny, nm, startDay), -1) };
}

export function shiftPeriod(period, startDay, delta) {
  return periodFor(delta < 0 ? addDays(period.start, -1) : addDays(period.end, 1), startDay);
}

/** Inclusive number of days from a to b (a <= b). */
export function daysBetween(a, b) {
  const [ay, am, ad] = parse(a);
  const [by, bm, bd] = parse(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000) + 1;
}
