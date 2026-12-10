const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function normalize(input) {
  return String(input)
    .trim()
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/[٬,\s]/g, '');
}

/** Parse user text into integer minor units (piastres). Returns null if invalid. */
export function parseAmount(input) {
  const s = normalize(input);
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const minor = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
  return minor > 0 ? minor : null;
}

/** Format integer minor units, e.g. 150050 -> "1,500.50 EGP"; whole amounts omit decimals. */
export function formatAmount(minor, currency) {
  const whole = Math.trunc(minor / 100);
  const frac = Math.abs(minor % 100);
  const w = whole.toLocaleString('en-US');
  const f = frac ? '.' + String(frac).padStart(2, '0') : '';
  return `${w}${f} ${currency}`;
}
