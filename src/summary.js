/** Total and per-category spend for expenses dated within the inclusive period. */
export function summarize(expenses, period) {
  const sums = new Map();
  let total = 0;
  for (const e of expenses) {
    if (e.date < period.start || e.date > period.end) continue;
    for (const l of e.lines) {
      sums.set(l.categoryId, (sums.get(l.categoryId) ?? 0) + l.amount);
      total += l.amount;
    }
  }
  const byCategory = [...sums].map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount);
  return { total, byCategory };
}
