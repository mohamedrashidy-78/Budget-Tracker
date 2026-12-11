import { addDays } from './period.js';

export const emptyFilters = () => ({ from: '', to: '', categoryIds: [], text: '', types: [] });

export function activeFilterCount(f) {
  return (f.from || f.to ? 1 : 0) + (f.categoryIds.length ? 1 : 0) + (f.text.trim() ? 1 : 0) + (f.types.length ? 1 : 0);
}

/** Forgiving Arabic text for matching: no diacritics/tatweel, alef variants alike, ى=ي, ة=ه, Arabic-Indic digits to 0-9. */
export function normalizeArabic(s) {
  return String(s)
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
}

export function filterExpenses(expenses, f) {
  const text = normalizeArabic(f.text);
  return expenses.filter((e) =>
    (!f.from || e.date >= f.from) &&
    (!f.to || e.date <= f.to) &&
    (!f.types.length || f.types.includes(e.type)) &&
    (!f.categoryIds.length || e.lines.some((l) => f.categoryIds.includes(l.categoryId))) &&
    (!text || normalizeArabic(e.note ?? '').includes(text)));
}

export function searchResults(expenses, f) {
  const picked = f.categoryIds;
  const matched = filterExpenses(expenses, f).map((expense, i) => ({ expense, i }))
    .sort((a, b) => (a.expense.date < b.expense.date ? 1 : a.expense.date > b.expense.date ? -1 : b.i - a.i));
  const rows = new Map(picked.map((id) => [id, { categoryId: id, amount: 0, count: 0 }]));
  const entries = [];
  let total = 0;
  for (const { expense } of matched) {
    const lines = picked.length ? expense.lines.filter((l) => picked.includes(l.categoryId)) : expense.lines;
    const matchAmount = lines.reduce((a, l) => a + l.amount, 0);
    entries.push({ expense, matchAmount });
    total += matchAmount;
    const seen = new Set();
    for (const l of lines) {
      if (!rows.has(l.categoryId)) rows.set(l.categoryId, { categoryId: l.categoryId, amount: 0, count: 0 });
      const row = rows.get(l.categoryId);
      row.amount += l.amount;
      if (!seen.has(l.categoryId)) { row.count += 1; seen.add(l.categoryId); }
    }
  }
  return { entries, count: entries.length, total, byCategory: [...rows.values()].sort((a, b) => b.amount - a.amount) };
}

export function quickRange(kind, today) {
  if (kind === 'today') return { from: today, to: today };
  if (kind === 'yesterday') { const d = addDays(today, -1); return { from: d, to: d }; }
  if (kind === 'last7') return { from: addDays(today, -6), to: today };
  return null;
}
