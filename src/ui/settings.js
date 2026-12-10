import { h, todayStr } from './dom.js';
import { slug } from '../model.js';

export function renderSettings(root, store, _nav, message = '') {
  const redraw = (msg = '') => { root.replaceChildren(); renderSettings(root, store, _nav, msg); };
  const { categories, settings } = store.getState();

  function save(fn, msg = '') {
    try { store.update(fn); } catch { return redraw('Could not save on this device. Storage may be full or blocked.'); }
    redraw(msg);
  }
  function addCategory() {
    const input = root.querySelector('#new-cat');
    const nm = input.value.trim();
    if (!nm) return redraw('Enter a category name');
    if (categories.some((c) => c.name.toLowerCase() === nm.toLowerCase())) return redraw('That category already exists');
    let id = slug(nm); const base = id; let n = 2;
    while (categories.some((c) => c.id === id)) id = `${base}-${n++}`;
    save((d) => { d.categories.push({ id, name: nm }); }, 'Category added');
  }
  async function exportBackup() {
    const name = `budget-backup-${todayStr()}.json`;
    const text = store.exportJson();
    // iPhone home-screen apps often can't download blobs; the share sheet lets the user save to Files.
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return redraw('Backup shared'); }
      catch (e) { if (e.name === 'AbortError') return; /* otherwise fall back to a download */ }
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const r = store.importJson(await file.text());
    redraw(r.ok ? 'Backup restored' : r.error);
  }

  root.append(
    h('h1', {}, 'Settings'),
    h('div', { class: 'panel' }, h('h2', {}, 'Categories'),
      categories.map((c) => h('div', { class: 'cat-row' },
        h('input', { class: 'cat-name', value: c.name, 'aria-label': 'Category name',
          onchange: (e) => { const v = e.target.value.trim(); if (v) save((d) => { d.categories.find((x) => x.id === c.id).name = v; }); else redraw('Name cannot be empty'); } }),
        h('button', { class: 'btn small danger cat-del', type: 'button', onclick: () => { const r = store.deleteCategory(c.id); redraw(r.ok ? 'Category deleted' : r.error); } }, 'Delete'))),
      h('div', { class: 'cat-row' },
        h('input', { id: 'new-cat', placeholder: 'New category' }),
        h('button', { id: 'add-cat', class: 'btn small', type: 'button', onclick: addCategory }, 'Add'))),
    h('div', { class: 'panel' }, h('h2', {}, 'Pay cycle'),
      h('label', { class: 'f', for: 'mode' }, 'Month runs'),
      h('select', { id: 'mode', onchange: (e) => save((d) => { d.settings.mode = e.target.value; }) },
        h('option', { value: 'cycle', selected: settings.mode === 'cycle' }, 'Salary day to salary day'),
        h('option', { value: 'calendar', selected: settings.mode === 'calendar' }, 'Calendar month')),
      h('label', { class: 'f', for: 'start-day' }, 'Salary day (1–31)'),
      h('input', { id: 'start-day', type: 'number', inputmode: 'numeric', min: 1, max: 31, value: settings.startDay,
        onchange: (e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 31) save((d) => { d.settings.startDay = n; }); else redraw('Salary day must be between 1 and 31'); } }),
      h('label', { class: 'f', for: 'currency' }, 'Currency label'),
      h('input', { id: 'currency', value: settings.currency,
        onchange: (e) => { const v = e.target.value.trim(); if (v) save((d) => { d.settings.currency = v; }); else redraw('Currency cannot be empty'); } })),
    h('div', { class: 'panel' }, h('h2', {}, 'Backup'),
      h('p', { class: 'muted' }, 'Your data lives only on this device. Export a backup regularly.'),
      h('button', { id: 'export', class: 'btn', type: 'button', onclick: exportBackup }, 'Export backup'),
      h('label', { class: 'f', for: 'import' }, 'Import backup (replaces current data)'),
      h('input', { id: 'import', type: 'file', accept: 'application/json,.json', onchange: importFile })),
    h('div', { id: 'settings-msg', role: 'status', class: 'muted' }, message));
}
