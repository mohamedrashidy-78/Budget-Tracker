import { ERR } from './ar.js';

export const TYPES = ['transfer', 'bill', 'cash', 'other'];

// id and Arabic name; `old` is the English name earlier versions stored (used by migration).
export const STARTER_CATEGORIES = [
  { id: 'family', name: 'العائلة', old: 'Family' },
  { id: 'groceries', name: 'البقالة', old: 'Groceries' },
  { id: 'transport', name: 'المواصلات', old: 'Transport' },
  { id: 'bills', name: 'الفواتير', old: 'Bills' },
  { id: 'medicine', name: 'الأدوية', old: 'Medicine' },
  { id: 'eating-out', name: 'أكل بره', old: 'Eating out' },
  { id: 'shopping', name: 'التسوق', old: 'Shopping' },
  { id: 'other', name: 'أخرى', old: 'Other' },
  { id: 'workout', name: 'تمارين' },
  { id: 'gifts', name: 'هدايا' },
  { id: 'emergency', name: 'طوارئ' },
  { id: 'gam3eya', name: 'جمعيات' },
  { id: 'installments', name: 'أقساط شهرية' },
  { id: 'subscriptions', name: 'اشتراكات شهرية' },
];

export function slug(name) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || newId();
}

export function defaultCategories() {
  return STARTER_CATEGORIES.map(({ id, name }) => ({ id, name }));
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
  if (!e || typeof e !== 'object') return fail(ERR.entry);
  if (!isValidDate(e.date)) return fail(ERR.date);
  if (!TYPES.includes(e.type)) return fail(ERR.type);
  if (!Number.isInteger(e.amount) || e.amount <= 0) return fail(ERR.amount);
  if (!Array.isArray(e.lines) || e.lines.length === 0) return fail(ERR.noCategory);
  let sum = 0;
  for (const l of e.lines) {
    if (!categoryIds.includes(l.categoryId)) return fail(ERR.unknownCategory);
    if (!Number.isInteger(l.amount) || l.amount <= 0) return fail(ERR.splitLine);
    sum += l.amount;
  }
  if (sum !== e.amount) return fail(ERR.splitSum);
  return { ok: true };
}
