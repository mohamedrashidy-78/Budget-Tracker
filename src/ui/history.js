import { h, toast } from './dom.js';
import { t, TYPE_LABELS } from '../ar.js';
import { formatAmount } from '../money.js';
import { getPeriod, periodBar } from './period-nav.js';
import { renderExpenseForm } from './add.js';

export function renderHistory(root, store) {
  const redraw = () => { root.replaceChildren(); renderHistory(root, store); };
  const { categories, expenses, settings } = store.getState();
  const period = getPeriod(store);
  const name = (id) => categories.find((c) => c.id === id)?.name ?? t.unknown;
  const items = expenses.filter((e) => e.date >= period.start && e.date <= period.end)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  root.append(h('h1', { id: 'history-title' }, t.history.title), periodBar(store, redraw));
  if (items.length === 0) { root.append(h('div', { class: 'panel empty' }, t.emptyPeriod)); return; }

  root.append(h('div', { class: 'panel' }, h('ul', { class: 'list' }, items.map((e) =>
    h('li', { class: 'hist-item' },
      h('div', { class: 'grow' },
        h('div', {}, [...new Set(e.lines.map((l) => name(l.categoryId)))].join(', ')),
        h('div', { class: 'muted' }, `${e.date} · ${TYPE_LABELS[e.type]}${e.note ? ' · ' + e.note : ''}`),
        h('div', {}, h('button', { class: 'btn small ghost edit', type: 'button', onclick: () => edit(e) }, t.history.edit), ' ',
          h('button', { class: 'btn small danger delete', type: 'button', onclick: () => remove(e) }, t.history.delete))),
      h('div', { class: 'amt' }, formatAmount(e.amount, settings.currency)))))));

  function edit(expense) {
    root.replaceChildren(h('h1', {}, t.add.editTitle));
    renderExpenseForm(root, store, { expense, onDone: redraw });
  }
  function remove(expense) {
    if (!confirm(t.history.confirmDelete)) return;
    store.update((d) => { d.expenses = d.expenses.filter((x) => x.id !== expense.id); });
    redraw();
    toast(t.history.deleted, { actionLabel: t.history.undo, ms: 6000, onAction: () => {
      store.update((d) => { if (!d.expenses.some((x) => x.id === expense.id)) d.expenses.push(expense); });
      if (root.querySelector('#history-title')) redraw(); // only if the History list is still on screen
    } });
  }
}
