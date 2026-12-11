import { h, todayStr } from './dom.js';
import { markBackup } from '../backup.js';

// Share-sheet first (iPhone home-screen apps often can't download blobs), download as fallback.
export async function exportBackup(store) {
  const name = `budget-backup-${todayStr()}.json`;
  const text = store.exportJson();
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); markBackup(todayStr()); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; /* otherwise fall back to a download */ }
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  markBackup(todayStr());
  return 'downloaded';
}
