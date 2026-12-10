import { h, todayStr } from './dom.js';
import { periodFor, shiftPeriod } from '../period.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let viewed = null; // period currently shown on Summary and History

export const effectiveStartDay = (settings) => (settings.mode === 'calendar' ? 1 : settings.startDay);

export function getPeriod(store) {
  const sd = effectiveStartDay(store.getState().settings);
  // Recompute if settings changed since the period was cached.
  if (!viewed || viewed.sd !== sd) viewed = { sd, period: periodFor(todayStr(), sd) };
  return viewed.period;
}

const fmtDay = (s) => { const [y, m, d] = s.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const periodLabel = (p) => `${fmtDay(p.start)} – ${fmtDay(p.end)}`;

/** Prev/next bar; `redraw` is called after the period changes. */
export function periodBar(store, redraw) {
  const move = (delta) => () => { viewed.period = shiftPeriod(getPeriod(store), viewed.sd, delta); redraw(); };
  const p = getPeriod(store);
  return h('div', { class: 'period' },
    h('button', { id: 'prev', type: 'button', 'aria-label': 'Previous period', onclick: move(-1) }, '‹'),
    h('span', { id: 'period-label' }, periodLabel(p)),
    h('button', { id: 'next', type: 'button', 'aria-label': 'Next period', onclick: move(1) }, '›'));
}
