import { h } from './dom.js';
import { t } from './../ar.js';
import { summarize } from '../summary.js';
import { formatAmount } from '../money.js';
import { getPeriod, periodBar } from './period-nav.js';

export const PALETTE = ['#2f6bff', '#d6f25a', '#ff8a5b', '#8b6bff', '#2ec4b6', '#ff5d8f', '#f9c74f', '#9db0e0'];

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

export function renderSummary(root, store) {
  const { categories, expenses, settings } = store.getState();
  const redraw = () => { root.replaceChildren(); renderSummary(root, store); };
  const { total, byCategory } = summarize(expenses, getPeriod(store));
  const name = (id) => categories.find((c) => c.id === id)?.name ?? t.unknown;

  root.append(h('h1', {}, t.summary.title), periodBar(store, redraw),
    h('div', { class: 'big', id: 'total' }, formatAmount(total, settings.currency)));
  if (total === 0) {
    root.append(h('div', { class: 'panel empty' }, t.emptyPeriod));
    return;
  }
  root.append(
    h('div', { class: 'panel' }, donut(byCategory, total, settings.currency, categories)),
    h('div', { class: 'panel' }, h('h2', {}, t.summary.byCategory),
      h('ul', { class: 'list' }, byCategory.map((d) => {
        const pct = Math.round((d.amount / total) * 100);
        return h('li', { class: 'cat-item' },
          h('span', { class: 'dot', style: `background:${colorFor(categories, d.categoryId)}` }),
          h('div', { class: 'grow' }, name(d.categoryId), h('div', { class: 'bar' }, h('i', { style: `width:${pct}%` }))),
          h('div', { class: 'amt-col' }, h('div', { class: 'amt' }, formatAmount(d.amount, settings.currency)), h('div', { class: 'pct' }, `${pct}%`)));
      }))));
}
