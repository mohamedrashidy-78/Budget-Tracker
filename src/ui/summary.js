import { h, todayStr } from './dom.js';
import { t, ERR } from '../ar.js';
import { summarize } from '../summary.js';
import { formatAmount, parseAmount } from '../money.js';
import { percent, budgetStatus, salaryFor } from '../budget.js';
import { categoryChanges } from '../compare.js';
import { exportBackup } from './backup.js';
import { shouldShowBackupBanner, readBackupInfo, snoozeBanner } from '../backup.js';
import { getPeriod, periodBar, effectiveStartDay } from './period-nav.js';

export const PALETTE = ['#2f6bff', '#d6f25a', '#ff8a5b', '#8b6bff', '#2ec4b6', '#ff5d8f', '#f9c74f', '#9db0e0',
  '#4cc9f0', '#b5e48c', '#f28482', '#c77dff', '#90be6d', '#ffb703'];

export function colorFor(categories, id) {
  const i = categories.findIndex((c) => c.id === id);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}

function donut(data, total, currency, categories) {
  const R = 80, C = 2 * Math.PI * R;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('width', '220'); svg.setAttribute('height', '220');
  svg.setAttribute('class', 'donut'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t.summary.chart);
  let offset = 0;
  for (const d of data) {
    const len = (d.amount / total) * C;
    const c = document.createElementNS(ns, 'circle');
    for (const [k, v] of Object.entries({ cx: 100, cy: 100, r: R, fill: 'none', stroke: colorFor(categories, d.categoryId),
      'stroke-width': 26, 'stroke-dasharray': `${len} ${C - len}`, 'stroke-dashoffset': -offset, transform: 'rotate(-90 100 100)' }))
      c.setAttribute(k, v);
    svg.append(c);
    offset += len;
  }
  const center = document.createElementNS(ns, 'text');
  for (const [k, v] of Object.entries({ x: 100, y: 106, 'text-anchor': 'middle', fill: '#fff', 'font-size': 18, 'font-weight': 700 })) center.setAttribute(k, v);
  center.textContent = formatAmount(total, currency);
  svg.append(center);
  return svg;
}

let editingSalary = false;

function backupBannerFor(store, redraw) {
  return h('div', { id: 'backup-banner', class: 'panel banner', role: 'status' },
    h('p', {}, t.summary.backupBanner),
    h('div', { class: 'banner-actions' },
      h('button', { id: 'backup-now', class: 'btn small', type: 'button',
        onclick: async () => { if ((await exportBackup(store)) !== 'cancelled') redraw(); } }, t.summary.backupNow),
      h('button', { id: 'backup-later', class: 'btn small ghost', type: 'button',
        onclick: () => { snoozeBanner(todayStr()); redraw(); } }, t.summary.backupLater)));
}

export function renderSummary(root, store) {
  const { categories, expenses, settings, salaries } = store.getState();
  const redraw = () => { root.replaceChildren(); renderSummary(root, store); };
  const period = getPeriod(store);
  const today = todayStr();
  const cur = settings.currency;
  const { total, byCategory } = summarize(expenses, period);
  const salary = salaryFor(salaries, period);
  const name = (id) => categories.find((c) => c.id === id)?.name ?? t.unknown;

  const showBanner = shouldShowBackupBanner({ today, ...readBackupInfo(), hasEntries: expenses.length > 0 });
  root.append(h('h1', {}, t.summary.title), showBanner ? backupBannerFor(store, redraw) : '', periodBar(store, redraw),
    h('div', { class: 'sub' }, t.summary.totalLabel), h('div', { class: 'big', id: 'total' }, formatAmount(total, cur)), salaryCard());
  if (salary) root.append(budgetPanel());
  if (total === 0) {
    root.append(h('div', { class: 'panel empty' }, t.emptyPeriod));
    return;
  }

  const changes = categoryChanges(expenses, period, effectiveStartDay(settings), today);
  const midCycle = today >= period.start && today <= period.end;
  root.append(
    h('div', { class: 'panel' }, donut(byCategory, total, cur, categories)),
    h('div', { class: 'panel' }, h('h2', {}, t.summary.byCategory),
      h('ul', { class: 'list' }, byCategory.map((d) => {
        const pct = salary ? percent(d.amount, salary) : Math.round((d.amount / total) * 100);
        const label = salary ? t.summary.ofSalary(pct) : `${pct}%`;
        return h('li', { class: 'cat-item' },
          h('span', { class: 'dot', style: `background:${colorFor(categories, d.categoryId)}` }),
          h('div', { class: 'grow' }, name(d.categoryId), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, pct)}%` }))),
          h('div', { class: 'amt-col' }, h('div', { class: 'amt' }, formatAmount(d.amount, cur)), h('div', { class: 'pct' }, label),
            badge(changes[d.categoryId])));
      })),
      Object.keys(changes).length ? h('p', { id: 'compare-note', class: 'muted' }, midCycle ? t.summary.compareSameDays : t.summary.comparePrev) : null));

  function salaryCard() {
    if (salary && !editingSalary) {
      return h('div', { class: 'panel salary-row' },
        h('div', { class: 'grow' }, h('div', { class: 'muted' }, t.summary.salaryLabel), h('div', { class: 'amt', id: 'salary-value' }, formatAmount(salary, cur))),
        h('button', { id: 'salary-edit', type: 'button', class: 'btn small ghost', 'aria-label': t.summary.salaryEditLabel,
          onclick: () => { editingSalary = true; redraw(); } }, '✎'));
    }
    const err = h('div', { id: 'salary-error', role: 'alert', class: 'err' });
    const input = h('input', { id: 'salary-input', inputmode: 'decimal', autocomplete: 'off', placeholder: t.summary.salaryPh,
      value: salary ? String(salary / 100) : '' });
    return h('div', { class: 'panel' },
      h('label', { class: 'f', id: 'salary-prompt', for: 'salary-input' }, salary ? t.summary.salaryEditLabel : t.summary.salaryPrompt),
      h('div', { class: 'cat-row' }, input,
        h('button', { id: 'salary-save', type: 'button', class: 'btn small', onclick: () => {
          const amount = parseAmount(input.value);
          if (amount == null) { err.textContent = ERR.amount; return; }
          try { store.setSalary(period, amount); } catch { err.textContent = t.add.storageFail; return; }
          editingSalary = false; redraw();
        } }, t.summary.save)),
      err);
  }

  function budgetPanel() {
    const s = budgetStatus({ salary, spent: total, period, today });
    return h('div', { class: 'panel' },
      h('div', { class: 'stat-row' },
        h('div', { id: 'spent-pct', class: 'amt' }, t.summary.ofSalary(s.spentPct)),
        h('div', { id: 'days-left', class: 'muted' }, s.daysLeft > 0 ? t.summary.daysLeft(s.daysLeft) : t.summary.cycleEnded)),
      h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, s.spentPct)}%` })),
      h('div', { id: 'remaining', class: s.over ? 'remaining-line over' : 'remaining-line' },
        s.over ? t.summary.over(formatAmount(-s.remaining, cur)) : t.summary.remaining(formatAmount(s.remaining, cur))),
      s.perDay != null ? h('div', { id: 'per-day', class: 'muted' }, t.summary.perDay(formatAmount(s.perDay, cur))) : null);
  }
}

function badge(change) {
  if (!change) return null;
  if (change.kind === 'new') return h('div', { class: 'change change-new' }, t.summary.isNew);
  const sym = { up: '▲', down: '▼', same: '=' }[change.kind];
  return h('div', { class: `change change-${change.kind}` }, `${sym} ${change.pct}%`);
}
