import { h, todayStr } from './dom.js';
import { slug } from '../model.js';
import { t } from '../ar.js';

export function renderSettings(root, store, _nav, message = '') {
  const redraw = (msg = '') => { root.replaceChildren(); renderSettings(root, store, _nav, msg); };
  const { categories, settings } = store.getState();

  function save(fn, msg = '') {
    try { store.update(fn); } catch { return redraw(t.add.storageFail); }
    redraw(msg);
  }
  function addCategory() {
    const input = root.querySelector('#new-cat');
    const nm = input.value.trim();
    if (!nm) return redraw(t.settings.nameEmpty);
    if (categories.some((c) => c.name.toLowerCase() === nm.toLowerCase())) return redraw(t.settings.catExists);
    let id = slug(nm); const base = id; let n = 2;
    while (categories.some((c) => c.id === id)) id = `${base}-${n++}`;
    save((d) => { d.categories.push({ id, name: nm }); }, t.settings.catAdded);
  }
  async function exportBackup() {
    const name = `budget-backup-${todayStr()}.json`;
    const text = store.exportJson();
    // iPhone home-screen apps often can't download blobs; the share sheet lets the user save to Files.
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return redraw(t.settings.shared); }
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
    redraw(r.ok ? t.settings.restored : r.error);
  }

  root.append(
    h('h1', {}, t.settings.title),
    h('div', { class: 'panel' }, h('h2', {}, t.settings.categories),
      categories.map((c) => h('div', { class: 'cat-row' },
        h('input', { class: 'cat-name', value: c.name, 'aria-label': t.settings.catName,
          onchange: (e) => { const v = e.target.value.trim(); if (v) save((d) => { d.categories.find((x) => x.id === c.id).name = v; }); else redraw(t.settings.nameCantEmpty); } }),
        h('button', { class: 'btn small danger cat-del', type: 'button', onclick: () => { const r = store.deleteCategory(c.id); redraw(r.ok ? t.settings.catDeleted : r.error); } }, t.settings.del))),
      h('div', { class: 'cat-row' },
        h('input', { id: 'new-cat', placeholder: t.settings.newCat }),
        h('button', { id: 'add-cat', class: 'btn small', type: 'button', onclick: addCategory }, t.settings.addBtn))),
    h('div', { class: 'panel' }, h('h2', {}, t.settings.payCycle),
      h('label', { class: 'f', for: 'mode' }, t.settings.monthRuns),
      h('select', { id: 'mode', onchange: (e) => save((d) => { d.settings.mode = e.target.value; }) },
        h('option', { value: 'cycle', selected: settings.mode === 'cycle' }, t.settings.cycle),
        h('option', { value: 'calendar', selected: settings.mode === 'calendar' }, t.settings.calendar)),
      h('label', { class: 'f', for: 'start-day' }, t.settings.salaryDay),
      h('input', { id: 'start-day', type: 'number', inputmode: 'numeric', min: 1, max: 31, value: settings.startDay,
        onchange: (e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 31) save((d) => { d.settings.startDay = n; }); else redraw(t.settings.dayErr); } }),
      h('label', { class: 'f', for: 'currency' }, t.settings.currency),
      h('input', { id: 'currency', value: settings.currency,
        onchange: (e) => { const v = e.target.value.trim(); if (v) save((d) => { d.settings.currency = v; }); else redraw(t.settings.currencyEmpty); } })),
    h('div', { class: 'panel' }, h('h2', {}, t.settings.backup),
      h('p', { class: 'muted' }, t.settings.backupNote),
      h('button', { id: 'export', class: 'btn', type: 'button', onclick: exportBackup }, t.settings.export),
      h('label', { class: 'f', for: 'import' }, t.settings.import),
      h('input', { id: 'import', type: 'file', accept: 'application/json,.json', onchange: importFile })),
    h('div', { id: 'settings-msg', role: 'status', class: 'muted' }, message));
}
