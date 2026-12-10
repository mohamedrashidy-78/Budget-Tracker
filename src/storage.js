import { defaultCategories, validateExpense } from './model.js';

const MODES = ['cycle', 'calendar'];

function defaultState() {
  return {
    version: 1,
    categories: defaultCategories(),
    expenses: [],
    settings: { startDay: 1, currency: 'EGP', mode: 'cycle' },
  };
}

/** Returns an error string, or null if `s` is a structurally valid State. */
function checkState(s) {
  if (!s || typeof s !== 'object' || s.version !== 1) return 'Not a budget backup file';
  if (!Array.isArray(s.categories) || !s.categories.every((c) => c && typeof c.id === 'string' && typeof c.name === 'string'))
    return 'Backup has invalid categories';
  const st = s.settings;
  if (!st || !Number.isInteger(st.startDay) || st.startDay < 1 || st.startDay > 31 ||
      typeof st.currency !== 'string' || !MODES.includes(st.mode)) return 'Backup has invalid settings';
  if (!Array.isArray(s.expenses)) return 'Backup has invalid entries';
  const ids = s.categories.map((c) => c.id);
  for (const e of s.expenses) {
    const r = validateExpense(e, ids);
    if (!r.ok) return `Backup has an invalid entry: ${r.error}`;
  }
  return null;
}

export function createStore(backend) {
  let state = defaultState();
  const raw = backend.get();
  if (raw != null) {
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { /* handled below */ }
    if (parsed && checkState(parsed) === null) state = parsed;
    else backend.setCorrupt?.(raw);
  }

  const persist = (next) => { backend.set(JSON.stringify(next)); state = next; };

  return {
    getState: () => state,
    update(fn) {
      const draft = structuredClone(state);
      fn(draft);
      persist(draft);
    },
    exportJson: () => JSON.stringify(state, null, 2),
    importJson(text) {
      let parsed;
      try { parsed = JSON.parse(text); } catch { return { ok: false, error: 'File is not valid JSON' }; }
      const error = checkState(parsed);
      if (error) return { ok: false, error };
      try { persist(parsed); } catch { return { ok: false, error: 'Could not save to this device' }; }
      return { ok: true };
    },
    deleteCategory(id) {
      if (state.expenses.some((e) => e.lines.some((l) => l.categoryId === id)))
        return { ok: false, error: 'This category has entries. Edit or delete them first.' };
      this.update((d) => { d.categories = d.categories.filter((c) => c.id !== id); });
      return { ok: true };
    },
  };
}

export function localStorageBackend(key = 'budget.v1') {
  return {
    get: () => { try { return localStorage.getItem(key); } catch { return null; } },
    set: (v) => localStorage.setItem(key, v),
    setCorrupt: (v) => { try { localStorage.setItem(key + '.corrupt', v); } catch { /* ignore */ } },
  };
}
