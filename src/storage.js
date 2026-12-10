import { defaultCategories, validateExpense, STARTER_CATEGORIES } from './model.js';
import { ERR } from './ar.js';

const MODES = ['cycle', 'calendar'];

function defaultState() {
  return {
    version: 1,
    categories: defaultCategories(),
    expenses: [],
    settings: { startDay: 1, currency: 'ج.م', mode: 'cycle' },
    salaries: {},
  };
}

/** Brings older saved data (English names, EGP, no salaries) up to the current shape. */
export function migrate(state) {
  if (!state || typeof state !== 'object' || state.version !== 1) return state;
  const out = structuredClone(state);
  if (!out.salaries || typeof out.salaries !== 'object' || Array.isArray(out.salaries)) out.salaries = {};
  if (out.settings?.currency === 'EGP') out.settings.currency = 'ج.م';
  if (Array.isArray(out.categories)) {
    for (const s of STARTER_CATEGORIES) {
      const c = out.categories.find((x) => x && x.id === s.id);
      if (!c) out.categories.push({ id: s.id, name: s.name });
      else if (s.old && c.name === s.old) c.name = s.name;
    }
  }
  return out;
}

/** Returns an error string, or null if `s` is a structurally valid State. */
function checkState(s) {
  if (!s || typeof s !== 'object' || s.version !== 1) return ERR.notBackup;
  if (!Array.isArray(s.categories) || !s.categories.every((c) => c && typeof c.id === 'string' && typeof c.name === 'string'))
    return ERR.badCategories;
  const st = s.settings;
  if (!st || !Number.isInteger(st.startDay) || st.startDay < 1 || st.startDay > 31 ||
      typeof st.currency !== 'string' || !MODES.includes(st.mode)) return ERR.badSettings;
  if (!Array.isArray(s.expenses)) return ERR.badEntries;
  const ids = s.categories.map((c) => c.id);
  for (const e of s.expenses) {
    const r = validateExpense(e, ids);
    if (!r.ok) return `${ERR.badEntries}: ${r.error}`;
  }
  for (const [k, v] of Object.entries(s.salaries ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !Number.isInteger(v) || v <= 0) return ERR.badSalaries;
  }
  return null;
}

export function createStore(backend) {
  let state = defaultState();
  const raw = backend.get();
  if (raw != null) {
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { /* handled below */ }
    const migrated = migrate(parsed);
    if (migrated && checkState(migrated) === null) state = migrated;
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
      try { parsed = JSON.parse(text); } catch { return { ok: false, error: ERR.badJson }; }
      parsed = migrate(parsed);
      const error = checkState(parsed);
      if (error) return { ok: false, error };
      try { persist(parsed); } catch { return { ok: false, error: ERR.saveFailed }; }
      return { ok: true };
    },
    /** Save (or clear, with null) the salary for the cycle `period`. */
    setSalary(period, amount) {
      this.update((d) => {
        for (const k of Object.keys(d.salaries)) if (k >= period.start && k <= period.end) delete d.salaries[k];
        if (amount != null) d.salaries[period.start] = amount;
      });
    },
    deleteCategory(id) {
      if (state.expenses.some((e) => e.lines.some((l) => l.categoryId === id)))
        return { ok: false, error: ERR.categoryInUse };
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
