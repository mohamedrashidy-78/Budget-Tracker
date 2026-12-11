import { h, todayStr } from './dom.js';
import { t, TYPE_LABELS } from '../ar.js';
import { TYPES } from '../model.js';
import { formatAmount } from '../money.js';
import { getPeriod, periodBar } from './period-nav.js';
import { renderExpenseForm } from './add.js';
import { emptyFilters, activeFilterCount, searchResults, quickRange } from '../search.js';
import { toast } from './dom.js';

// Search state lives in memory only: it resets when the app is reloaded.
let filters = emptyFilters();
let panelOpen = false;

export function renderHistory(root, store) {
  const redraw = () => { root.replaceChildren(); renderHistory(root, store); };
  const { categories, expenses, settings } = store.getState();
  const cur = settings.currency;
  const name = (id) => categories.find((c) => c.id === id)?.name ?? t.unknown;
  const hasDate = Boolean(filters.from || filters.to);
  const period = getPeriod(store);

  const toggle = h('button', { id: 'filter-toggle', type: 'button', class: 'btn ghost', onclick: () => { panelOpen = !panelOpen; redraw(); } });
  const results = h('div', { id: 'results' });

  function refreshToggle() {
    const n = activeFilterCount(filters);
    toggle.replaceChildren('🔍 ' + t.history.filterBtn, ...(n > 0 ? [h('span', { id: 'filter-count', class: 'badge' }, String(n))] : []));
  }

  function drawResults() {
    const active = activeFilterCount(filters) > 0;
    const effective = hasDate ? filters : { ...filters, from: period.start, to: period.end };
    const r = searchResults(expenses, effective);
    const nodes = [];
    if (active) {
      nodes.push(h('div', { class: 'panel' },
        h('div', { id: 'result-summary', class: 'amt' }, t.history.summary(r.count, formatAmount(r.total, cur))),
        r.byCategory.map((row) => h('div', { class: 'cat-total' },
          h('div', { class: 'grow' }, name(row.categoryId), h('span', { class: 'muted' }, ` · ${t.history.entries(row.count)}`)),
          h('div', { class: 'amt' }, formatAmount(row.amount, cur))))));
    }
    if (r.count === 0) {
      nodes.push(h('div', { class: 'panel empty' }, active ? t.history.noResults : t.emptyPeriod));
    } else {
      nodes.push(h('div', { class: 'panel' }, h('ul', { class: 'list' }, r.entries.map(({ expense: e, matchAmount }) =>
        h('li', { class: 'hist-item' },
          h('div', { class: 'grow' },
            h('div', {}, [...new Set(e.lines.map((l) => name(l.categoryId)))].join('، ')),
            h('div', { class: 'muted' }, `${e.date} · ${TYPE_LABELS[e.type]}${e.note ? ' · ' + e.note : ''}`),
            h('div', {}, h('button', { class: 'btn small ghost edit', type: 'button', onclick: () => edit(e) }, t.history.edit), ' ',
              h('button', { class: 'btn small danger delete', type: 'button', onclick: () => remove(e) }, t.history.delete))),
          h('div', { class: 'amt-col' },
            h('div', { class: 'amt' }, formatAmount(matchAmount, cur)),
            matchAmount !== e.amount ? h('div', { class: 'muted of-total' }, t.history.ofTotal(formatAmount(e.amount, cur))) : null))))));
    }
    results.replaceChildren(...nodes);
    refreshToggle();
  }

  const chip = (attrs, label, pressed, onclick) => h('button', { type: 'button', class: 'chip', 'aria-pressed': pressed, ...attrs, onclick }, label);
  const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const rangeIs = (k) => {
    const r = quickRange(k, todayStr());
    return k === 'cycle' ? !hasDate : Boolean(r && filters.from === r.from && filters.to === r.to);
  };

  const panel = h('div', { class: 'panel', id: 'filter-panel' },
    h('div', { class: 'chips' }, ['today', 'yesterday', 'last7', 'cycle'].map((k) =>
      chip({ 'data-range': k }, t.history.quick[k], rangeIs(k), () => {
        const r = quickRange(k, todayStr());
        filters = { ...filters, from: r ? r.from : '', to: r ? r.to : '' };
        redraw();
      }))),
    h('label', { class: 'f', for: 'day-input' }, t.history.day),
    h('input', { id: 'day-input', type: 'date', value: filters.from && filters.from === filters.to ? filters.from : '',
      onchange: (e) => { filters = { ...filters, from: e.target.value, to: e.target.value }; redraw(); } }),
    h('div', { class: 'date-row' },
      h('div', {}, h('label', { class: 'f', for: 'from-input' }, t.history.from),
        h('input', { id: 'from-input', type: 'date', value: filters.from, onchange: (e) => { filters = { ...filters, from: e.target.value }; redraw(); } })),
      h('div', {}, h('label', { class: 'f', for: 'to-input' }, t.history.to),
        h('input', { id: 'to-input', type: 'date', value: filters.to, onchange: (e) => { filters = { ...filters, to: e.target.value }; redraw(); } }))),
    h('label', { class: 'f' }, t.history.category),
    h('div', { class: 'chips' }, categories.map((c) =>
      chip({ 'data-cat': c.id }, c.name, filters.categoryIds.includes(c.id), () => { filters = { ...filters, categoryIds: toggleIn(filters.categoryIds, c.id) }; redraw(); }))),
    h('label', { class: 'f', for: 'note-search' }, t.history.notes),
    h('input', { id: 'note-search', value: filters.text, placeholder: t.history.notesPh, autocomplete: 'off',
      oninput: (e) => { filters = { ...filters, text: e.target.value }; drawResults(); } }),
    h('label', { class: 'f' }, t.history.type),
    h('div', { class: 'chips' }, TYPES.map((k) =>
      chip({ 'data-ftype': k }, TYPE_LABELS[k], filters.types.includes(k), () => { filters = { ...filters, types: toggleIn(filters.types, k) }; redraw(); }))),
    h('button', { id: 'clear-filters', type: 'button', class: 'btn ghost', onclick: () => { filters = emptyFilters(); redraw(); } }, t.history.clear));

  root.append(h('h1', { id: 'history-title' }, t.history.title));
  if (!hasDate) root.append(periodBar(store, redraw));
  root.append(toggle);
  if (panelOpen) root.append(panel);
  root.append(results);
  drawResults();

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
