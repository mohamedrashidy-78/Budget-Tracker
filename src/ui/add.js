import { h, todayStr, toast } from './dom.js';
import { parseAmount } from '../money.js';
import { validateExpense, newId, TYPES } from '../model.js';

const TYPE_LABELS = { transfer: 'Transfer', bill: 'Bill', cash: 'Cash', other: 'Other' };
const LAST_KEY = 'budget.lastCategory';
const lastCategory = (ids) => { const v = localStorage.getItem(LAST_KEY); return ids.includes(v) ? v : ids[0]; };

export function renderAdd(root, store) {
  root.append(h('h1', {}, 'Add expense'), h('p', { class: 'sub' }, 'Log where your money went'));
  renderExpenseForm(root, store, {});
}

/**
 * The expense form, used for adding and (with `expense`) editing.
 * opts: { expense?: Expense, onDone?: () => void }
 */
export function renderExpenseForm(root, store, opts = {}) {
  const { categories, settings } = store.getState();
  const ids = categories.map((c) => c.id);
  const editing = opts.expense;
  let type = editing?.type ?? 'transfer';
  let category = editing?.lines[0]?.categoryId ?? lastCategory(ids);
  let split = editing ? editing.lines.length > 1 : false;
  let lines = editing && editing.lines.length > 1
    ? editing.lines.map((l) => ({ categoryId: l.categoryId, text: String(l.amount / 100) }))
    : [{ categoryId: category, text: '' }];

  const panel = h('form', { class: 'panel', novalidate: true });
  root.append(panel);

  const catSelect = (value, cls, onchange, id) => h('select', { id, class: cls, onchange: (e) => onchange(e.target.value) },
    categories.map((c) => h('option', { value: c.id, selected: c.id === value }, c.name)));

  function draw() {
    const amountVal = panel.querySelector('#amount')?.value ?? (editing ? String(editing.amount / 100) : '');
    const dateVal = panel.querySelector('#date')?.value ?? editing?.date ?? todayStr();
    const noteVal = panel.querySelector('#note')?.value ?? editing?.note ?? '';
    panel.replaceChildren(
      h('label', { class: 'f', for: 'amount' }, `Amount (${settings.currency})`),
      h('input', { id: 'amount', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', value: amountVal, oninput: updateRemaining }),
      h('label', { class: 'f' }, 'Type'),
      h('div', { class: 'seg' }, TYPES.map((t) =>
        h('button', { type: 'button', 'data-type': t, 'aria-pressed': t === type, onclick: () => { type = t; draw(); } }, TYPE_LABELS[t]))),
      ...(split ? [splitSection()] : [
        h('label', { class: 'f', for: 'category' }, 'Category'),
        catSelect(category, '', (v) => { category = v; lines[0].categoryId = v; }, 'category'),
      ]),
      h('button', { type: 'button', id: 'split-toggle', class: 'btn ghost', onclick: toggleSplit },
        split ? 'Use a single category' : 'Split across categories'),
      h('label', { class: 'f', for: 'date' }, 'Date'),
      h('input', { id: 'date', type: 'date', value: dateVal }),
      h('label', { class: 'f', for: 'note' }, 'Note (optional)'),
      h('input', { id: 'note', value: noteVal, placeholder: 'e.g. pharmacy' }),
      h('div', { id: 'error', role: 'alert' }),
      h('button', { type: 'submit', id: 'save', class: 'btn' }, editing ? 'Save changes' : 'Save expense'),
      editing ? h('button', { type: 'button', class: 'btn ghost', onclick: () => opts.onDone?.() }, 'Cancel') : null,
    );
    panel.querySelector('#amount').addEventListener('input', updateRemaining);
    updateRemaining();
  }

  function splitSection() {
    return h('div', {},
      h('label', { class: 'f' }, 'Split'),
      lines.map((l, i) => h('div', { class: 'split-row' },
        catSelect(l.categoryId, 'split-cat', (v) => { lines[i].categoryId = v; }),
        h('input', { class: 'split-amt', inputmode: 'decimal', placeholder: '0', value: l.text,
          oninput: (e) => { lines[i].text = e.target.value; updateRemaining(); } }))),
      h('button', { type: 'button', id: 'add-line', class: 'btn ghost small', onclick: () => { lines.push({ categoryId: ids[0], text: '' }); draw(); } }, '+ Add line'),
      h('div', { id: 'remaining', class: 'remaining' }));
  }

  function toggleSplit() {
    split = !split;
    if (!split) lines = [{ categoryId: category, text: '' }];
    else lines = [{ categoryId: category, text: '' }];
    draw();
  }

  function updateRemaining() {
    const el = panel.querySelector('#remaining');
    if (!el) return;
    const total = parseAmount(panel.querySelector('#amount').value) ?? 0;
    const used = lines.reduce((a, l) => a + (parseAmount(l.text) ?? 0), 0);
    const left = total - used;
    el.textContent = left === 0 ? 'Fully allocated' : `Remaining: ${(left / 100).toLocaleString('en-US')} ${settings.currency}`;
    el.classList.toggle('bad', left < 0);
  }

  panel.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const err = panel.querySelector('#error');
    const amount = parseAmount(panel.querySelector('#amount').value);
    if (amount == null) { err.textContent = 'Enter an amount greater than zero'; return; }
    const outLines = [];
    if (split) {
      for (const l of lines) {
        const a = parseAmount(l.text);
        if (a == null) { err.textContent = 'Each split line needs an amount greater than zero'; return; }
        outLines.push({ categoryId: l.categoryId, amount: a });
      }
    } else outLines.push({ categoryId: category, amount });
    const expense = { id: editing?.id ?? newId(), date: panel.querySelector('#date').value, amount, type,
      note: panel.querySelector('#note').value.trim(), lines: outLines };
    const r = validateExpense(expense, ids);
    if (!r.ok) { err.textContent = r.error; return; }
    try {
      store.update((d) => {
        const i = d.expenses.findIndex((x) => x.id === expense.id);
        if (i >= 0) d.expenses[i] = expense; else d.expenses.push(expense);
      });
    } catch { err.textContent = 'Could not save on this device. Storage may be full or blocked.'; return; }
    localStorage.setItem(LAST_KEY, outLines[0].categoryId);
    if (editing) { opts.onDone?.(); return; }
    category = outLines[0].categoryId; split = false; lines = [{ categoryId: category, text: '' }];
    panel.querySelector('#amount').value = ''; panel.querySelector('#note').value = '';
    draw();
    toast('Saved');
  });

  draw();
}
