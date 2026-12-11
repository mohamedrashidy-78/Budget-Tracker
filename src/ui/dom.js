/** Tiny element builder: h('div', {class:'x', onclick}, child, ...) */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (k.startsWith('aria-')) { if (v != null) el.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') { el.value = v; el.setAttribute('value', v); }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Brief message; with opts.actionLabel it also shows a button (id "toast-action") that runs opts.onAction once. */
export function toast(text, opts = {}) {
  document.getElementById('toast')?.remove();
  const t = h('div', { id: 'toast', role: 'status' }, text);
  if (opts.actionLabel) {
    let done = false;
    t.append(h('button', { id: 'toast-action', type: 'button', onclick: () => {
      if (done) return;
      done = true; t.remove(); opts.onAction?.();
    } }, opts.actionLabel));
  }
  document.body.append(t);
  setTimeout(() => t.remove(), opts.ms ?? 2200);
}
