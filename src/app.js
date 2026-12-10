import { h } from './ui/dom.js';
import { t } from './ar.js';
import { renderAdd } from './ui/add.js';
import { renderSummary } from './ui/summary.js';
import { renderHistory } from './ui/history.js';
import { renderSettings } from './ui/settings.js';

const ICONS = {
  add: '<path d="M12 5v14M5 12h14"/>',
  summary: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8l6 4"/>',
  history: '<path d="M5 6h14M5 12h14M5 18h9"/>',
  settings: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
};
const SCREENS = [
  { id: 'add', label: t.nav.add, render: renderAdd },
  { id: 'summary', label: t.nav.summary, render: renderSummary },
  { id: 'history', label: t.nav.history, render: renderHistory },
  { id: 'settings', label: t.nav.settings, render: renderSettings },
];

export function mount(root, store) {
  let current = 'add';
  const view = h('main');
  const nav = h('nav', {}, h('div', { class: 'row' }));
  const go = (id) => { current = id; draw(); };

  function draw() {
    view.replaceChildren();
    SCREENS.find((s) => s.id === current).render(view, store, go);
    const row = nav.firstChild;
    row.replaceChildren(...SCREENS.map((s) => {
      const b = h('button', { 'data-nav': s.id, 'aria-current': s.id === current ? 'page' : null, onclick: () => go(s.id) },
        s.id === current ? null : null, s.label);
      b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24">${ICONS[s.id]}</svg>`);
      return b;
    }));
  }
  root.replaceChildren(view, nav);
  draw();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
