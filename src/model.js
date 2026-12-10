export const TYPES = ['transfer', 'bill', 'cash', 'other'];

const STARTERS = ['Family', 'Groceries', 'Transport', 'Bills', 'Medicine', 'Eating out', 'Shopping', 'Other'];

export function slug(name) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || newId();
}

export function defaultCategories() {
  return STARTERS.map((name) => ({ id: slug(name), name }));
}

export function newId() {
  return globalThis.crypto.randomUUID();
}

export function isValidDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return mo >= 1 && mo <= 12 && d >= 1 && d <= dim;
}

const fail = (error) => ({ ok: false, error });

export function validateExpense(e, categoryIds) {
  if (!e || typeof e !== 'object') return fail('Invalid entry');
  if (!isValidDate(e.date)) return fail('Invalid date');
  if (!TYPES.includes(e.type)) return fail('Invalid type');
  if (!Number.isInteger(e.amount) || e.amount <= 0) return fail('Amount must be greater than zero');
  if (!Array.isArray(e.lines) || e.lines.length === 0) return fail('Choose a category');
  let sum = 0;
  for (const l of e.lines) {
    if (!categoryIds.includes(l.categoryId)) return fail('Unknown category');
    if (!Number.isInteger(l.amount) || l.amount <= 0) return fail('Each split amount must be greater than zero');
    sum += l.amount;
  }
  if (sum !== e.amount) return fail('Split amounts must add up to the total');
  return { ok: true };
}
