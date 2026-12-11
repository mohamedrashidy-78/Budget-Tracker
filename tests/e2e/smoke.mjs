import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 20000 + Math.floor(Math.random() * 20000), URL = `http://localhost:${PORT}/`;
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) {
  if (await fetch(URL).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 100));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'allow' });
const page = await ctx.newPage();
const L = (categoryId, amount) => ({ categoryId, amount });
const E = (id, date, type, note, lines) => ({ id, date, type, note, amount: lines.reduce((a, l) => a + l.amount, 0), lines });
const SEED = {
  version: 1, settings: { startDay: 1, currency: 'ج.م', mode: 'cycle' }, salaries: {},
  categories: [{ id: 'family', name: 'العائلة' }, { id: 'groceries', name: 'البقالة' }, { id: 'gifts', name: 'هدايا' },
    { id: 'emergency', name: 'طوارئ' }, { id: 'shopping', name: 'التسوق' }],
  expenses: [
    E('e1', '2026-12-02', 'cash', 'هدية أحمد', [L('gifts', 120000)]),
    E('e2', '2026-12-05', 'transfer', '', [L('groceries', 80000)]),
    E('e3', '2026-12-05', 'cash', 'سحب', [L('family', 150000), L('groceries', 30000)]),
    E('e4', '2026-12-09', 'bill', 'صيدلية', [L('emergency', 85000)]),
    E('e5', '2026-11-20', 'cash', '', [L('gifts', 50000)]),
  ],
};
// A fresh page with a frozen clock (2026-12-10) and the given state pre-loaded.
async function seededPage(state = SEED, extraStorage = {}) {
  const c = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-10T12:00:00') });
  await p.goto(URL);
  await p.evaluate(([s, extra]) => {
    localStorage.setItem('budget.v1', JSON.stringify(s));
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, [state, extraStorage]);
  await p.reload();
  return { p, c };
}
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const netlog = [];
page.on('requestfailed', (r) => netlog.push(`FAILED ${r.url()} ${r.failure()?.errorText}`));
page.on('response', (r) => { if (r.status() >= 400) netlog.push(`${r.status()} ${r.url()}`); });
page.on('console', (m) => { if (m.type() === 'error') netlog.push(`console: ${m.text()}`); });

async function addCashSplit() {
  await page.click('[data-nav="add"]');
  await page.fill('#amount', '2000');
  await page.click('[data-type="cash"]');
  assert.equal(await page.getAttribute('[data-type="cash"]', 'aria-pressed'), 'true');
  assert.equal(await page.getAttribute('[data-type="transfer"]', 'aria-pressed'), 'false');
  await page.click('#split-toggle');
  const rows = page.locator('.split-row');
  const set = async (i, cat, amt) => {
    await rows.nth(i).locator('.split-cat').selectOption({ label: cat });
    await rows.nth(i).locator('.split-amt').fill(amt);
  };
  await set(0, 'العائلة', '1500');
  await page.click('#add-line'); await set(1, 'البقالة', '300');
  await page.click('#add-line'); await set(2, 'المواصلات', '200');
}

try {
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  assert.equal(await page.evaluate(() => document.documentElement.dir + '/' + document.documentElement.lang), 'rtl/ar');
  // Task 6: add screen
  await addCashSplit();
  await page.click('#save');
  await page.waitForSelector('#toast');
  assert.equal(await page.inputValue('#amount'), '');
  // split that does not add up is rejected
  await addCashSplit();
  await page.locator('.split-row').nth(2).locator('.split-amt').fill('100');
  await page.click('#save');
  assert.match(await page.textContent('#error'), /يساوي/);

  // Task 7: summary
  await page.click('[data-nav="summary"]');
  assert.match(await page.textContent('#total'), /2,000 ج\.م/);
  assert.match(await page.locator('.cat-item').first().textContent(), /العائلة.*1,500 ج\.م/);
  assert.equal(await page.locator('svg.donut').count(), 1);
  // Task 5: salary per cycle
  assert.ok(await page.locator('#salary-prompt').isVisible());
  await page.click('#salary-save');
  assert.match(await page.textContent('#salary-error'), /أكبر من صفر/);
  await page.fill('#salary-input', '0'); await page.click('#salary-save');
  assert.match(await page.textContent('#salary-error'), /أكبر من صفر/);
  await page.fill('#salary-input', '10000'); await page.click('#salary-save');
  assert.match(await page.textContent('#salary-value'), /10,000/);
  assert.match(await page.textContent('#spent-pct'), /20%/);
  assert.match(await page.textContent('#remaining'), /8,000/);
  assert.match(await page.locator('.cat-item').first().textContent(), /15% من الراتب/);
  await page.click('#salary-edit'); await page.fill('#salary-input', '1000'); await page.click('#salary-save');
  assert.equal(await page.locator('#remaining.over').count(), 1);
  assert.match(await page.textContent('#remaining'), /تجاوزت/);
  await page.click('#prev');
  await page.waitForSelector('.empty');
  assert.equal(await page.locator('svg.donut').count(), 0);

  // Task 8: history, edit, delete
  await page.reload();
  await page.click('[data-nav="history"]');
  assert.equal(await page.locator('.hist-item').count(), 1);
  assert.match(await page.locator('.hist-item').first().textContent(), /2,000 ج\.م/);
  await page.click('.hist-item .edit');
  assert.equal(await page.inputValue('#amount'), '2000');
  assert.equal(await page.locator('.split-row').count(), 3);
  await page.click('#split-toggle');
  await page.selectOption('#category', { label: 'العائلة' });
  await page.click('#save');
  await page.waitForSelector('.hist-item');
  await page.click('[data-nav="summary"]');
  assert.match(await page.locator('.cat-item').first().textContent(), /العائلة.*2,000 ج\.م/);
  assert.equal(await page.locator('.cat-item').count(), 1);

  // Task 8: settings, category protection, backup/restore
  await page.click('[data-nav="settings"]');
  await page.fill('#new-cat', 'جيم'); await page.click('#add-cat');
  assert.ok(await page.locator('.cat-name[value="جيم"]').count() === 1);
  await page.locator('.cat-row', { has: page.locator('.cat-name[value="العائلة"]') }).locator('.cat-del').click();
  assert.match(await page.textContent('#settings-msg'), /مصروفات/);
  await page.setInputFiles('#import', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await page.waitForFunction(() => /ليس ملف نسخة/.test(document.getElementById('settings-msg').textContent));
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  assert.match(download.suggestedFilename(), /^budget-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupPath = await download.path();
  await page.click('[data-nav="history"]');
  page.once('dialog', (d) => d.accept());
  await page.click('.hist-item .delete');
  await page.waitForSelector('.empty');
  await page.click('[data-nav="settings"]');
  await page.setInputFiles('#import', backupPath);
  await page.waitForFunction(() => /تمت استعادة/.test(document.getElementById('settings-msg').textContent));
  await page.click('[data-nav="history"]');
  assert.equal(await page.locator('.hist-item').count(), 1);
  await page.click('[data-nav="settings"]');
  await page.fill('#start-day', '25'); await page.locator('#start-day').blur();
  await page.click('[data-nav="summary"]');
  assert.match(await page.textContent('#period-label'), /^25 /);

  // Task 9: installable + offline
  const mf = await (await page.request.get(URL + 'manifest.webmanifest')).json();
  assert.equal(mf.name, 'ميزانيتي');
  assert.equal(mf.display, 'standalone');
  assert.equal(mf.start_url, './');
  assert.equal(mf.scope, './');
  assert.ok(mf.icons.length >= 2);
  for (const sel of ['link[rel="manifest"]', 'link[rel="apple-touch-icon"]', 'link[rel="icon"]']) {
    const href = await page.getAttribute(sel, 'href');
    assert.equal((await page.request.get(new globalThis.URL(href, URL).href)).status(), 200, sel);
  }
  assert.equal(await page.getAttribute('meta[name="apple-mobile-web-app-capable"]', 'content'), 'yes');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // every script/style/icon the page loaded must be in the offline cache
  const missing = await page.evaluate(async () => {
    const cache = await caches.open('budget-v3');
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    return performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname)
      .filter((p) => /\.(js|css|png|webmanifest)$/.test(p) && !p.endsWith('/sw.js')).filter((p) => !have.has(p));
  });
  assert.deepEqual(missing, []);
  await ctx.setOffline(true);
  await page.reload();
  await page.click('[data-nav="history"]');
  assert.equal(await page.locator('.hist-item').count(), 1);
  await ctx.setOffline(false);

  // Final review fix: where file sharing exists (iPhone home-screen app), export goes through the share sheet
  const page2 = await ctx.newPage();
  await page2.addInitScript(() => {
    window.__shared = null;
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.__shared = d.files[0].name; };
  });
  await page2.goto(URL);
  await page2.click('[data-nav="settings"]');
  await page2.click('#export');
  await page2.waitForFunction(() => /^budget-backup-\d{4}-\d{2}-\d{2}\.json$/.test(window.__shared ?? ''), null, { timeout: 3000 });
  await page2.close();

  // Task 5: trends and remaining, with a frozen clock
  const ctx2 = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
  const p3 = await ctx2.newPage();
  await p3.clock.install({ time: new Date('2026-12-10T12:00:00') });
  await p3.goto(URL);
  await p3.evaluate(() => {
    const e = (date, c, a) => ({ id: date + c, date, type: 'cash', note: '', amount: a, lines: [{ categoryId: c, amount: a }] });
    localStorage.setItem('budget.v1', JSON.stringify({ version: 1, settings: { startDay: 1, currency: 'ج.م', mode: 'cycle' },
      categories: [{ id: 'family', name: 'العائلة' }, { id: 'groceries', name: 'البقالة' }, { id: 'transport', name: 'المواصلات' }],
      salaries: { '2026-12-01': 1000000 },
      expenses: [e('2026-11-05', 'family', 100000), e('2026-11-20', 'family', 500000), e('2026-11-02', 'groceries', 80000),
        e('2026-12-03', 'family', 112000), e('2026-12-04', 'groceries', 73600), e('2026-12-05', 'transport', 50000)] }));
  });
  await p3.reload();
  await p3.click('[data-nav="summary"]');
  const row = (name) => p3.locator('.cat-item', { hasText: name });
  assert.match(await row('العائلة').locator('.change-up').textContent(), /12%/);
  assert.match(await row('البقالة').locator('.change-down').textContent(), /8%/);
  assert.match(await row('المواصلات').textContent(), /جديد/);
  assert.match(await p3.textContent('#days-left'), /22/);
  assert.match(await p3.textContent('#remaining'), /7,644/);
  assert.match(await p3.textContent('#per-day'), /347/);
  assert.match(await p3.textContent('#compare-note'), /نفس عدد الأيام/);
  await ctx2.close();

  // Round 1 / Task 3: undo after delete
  {
    const { p, c } = await seededPage();
    await p.click('[data-nav="history"]');
    assert.equal(await p.locator('.hist-item').count(), 4);
    p.once('dialog', (d) => d.accept());
    await p.locator('.hist-item', { hasText: 'طوارئ' }).locator('.delete').click();
    await p.waitForSelector('#toast-action');
    assert.match(await p.textContent('#toast-action'), /تراجع/);
    assert.equal(await p.locator('.hist-item').count(), 3);
    await p.dblclick('#toast-action');
    assert.equal(await p.locator('.hist-item').count(), 4);
    assert.match(await p.locator('.hist-item', { hasText: 'طوارئ' }).textContent(), /850 ج\.م/);
    await c.close();
  }

  // Round 1 / Task 4: history search
  {
    const { p, c } = await seededPage();
    await p.click('[data-nav="history"]');
    assert.equal(await p.locator('.hist-item').count(), 4);
    assert.equal(await p.locator('#result-summary').count(), 0);
    await p.click('#filter-toggle');
    const summary = () => p.textContent('#result-summary');
    // quick ranges
    await p.click('[data-range="today"]');
    await p.waitForSelector('.empty');
    await p.click('[data-range="last7"]');
    assert.equal(await p.locator('.hist-item').count(), 3);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'page must not scroll sideways');
    assert.match(await summary(), /3 مصروفات/); assert.match(await summary(), /3,450/);
    assert.match(await p.locator('.cat-total').nth(0).textContent(), /العائلة.*1,500/);
    const second = await p.locator('.cat-total').nth(1).textContent();
    assert.match(second, /البقالة/); assert.match(second, /1,100/); assert.match(second, /2 مصروفات/);
    assert.equal(await p.locator('#filter-count').textContent(), '1');
    // single day
    await p.fill('#day-input', '2026-12-05');
    assert.equal(await p.locator('.hist-item').count(), 2);
    assert.match(await summary(), /2,600/);
    // wide range hides the period bar and searches every cycle
    await p.fill('#day-input', '');
    await p.fill('#from-input', '2026-11-01'); await p.fill('#to-input', '2026-12-31');
    assert.equal(await p.locator('.hist-item').count(), 5);
    assert.equal(await p.locator('#period-label').count(), 0);
    // categories: partial amounts and a zero row
    await p.click('[data-cat="groceries"]');
    assert.equal(await p.locator('.hist-item').count(), 2);
    assert.match(await summary(), /1,100/);
    const split = p.locator('.hist-item', { hasText: 'سحب' });
    assert.match(await split.textContent(), /300/); assert.match(await split.locator('.of-total').textContent(), /من 1,800/);
    await p.click('[data-cat="shopping"]');
    assert.match(await p.locator('.cat-total', { hasText: 'التسوق' }).textContent(), /0/);
    await p.click('[data-cat="groceries"]'); await p.click('[data-cat="shopping"]');
    // note search (ة = ه), type filter
    await p.fill('#note-search', 'صيدليه');
    assert.equal(await p.locator('.hist-item').count(), 1);
    await p.fill('#note-search', '');
    await p.click('[data-ftype="cash"]');
    assert.equal(await p.locator('.hist-item').count(), 3);
    // editing from results keeps the filters
    await p.locator('.hist-item', { hasText: 'هدية أحمد' }).locator('.edit').click();
    await p.click('#save');
    await p.waitForSelector('#filter-count');
    assert.equal(await p.locator('.hist-item').count(), 3);
    // clear everything
    await p.click('#clear-filters');
    assert.equal(await p.locator('.hist-item').count(), 4);
    assert.equal(await p.locator('#filter-count').count(), 0);
    assert.equal(await p.locator('#result-summary').count(), 0);
    await c.close();
  }

  // Round 1 / Task 5: backup reminder
  {
    let { p, c } = await seededPage();
    await p.click('[data-nav="summary"]');
    assert.equal(await p.locator('#backup-banner').count(), 1);          // never backed up
    await p.click('#backup-later');
    assert.equal(await p.locator('#backup-banner').count(), 0);
    await p.reload(); await p.click('[data-nav="summary"]');
    assert.equal(await p.locator('#backup-banner').count(), 0);          // snoozed across reloads
    await c.close();

    for (const [last, expected] of [['2026-12-01', 0], ['2026-11-26', 0], ['2026-11-20', 1]]) {
      ({ p, c } = await seededPage(SEED, { 'budget.lastBackup': last }));
      await p.click('[data-nav="summary"]');
      assert.equal(await p.locator('#backup-banner').count(), expected, `lastBackup ${last}`);
      await c.close();
    }

    ({ p, c } = await seededPage());
    await p.click('[data-nav="summary"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#backup-now')]);
    assert.match(dl.suggestedFilename(), /^budget-backup-2026-12-10\.json$/);
    await p.waitForFunction(() => !document.getElementById('backup-banner'));
    await p.click('[data-nav="settings"]');
    assert.match(await p.textContent('#last-backup'), /2026-12-10/);
    await c.close();

    ({ p, c } = await seededPage({ ...SEED, expenses: [] }));
    await p.click('[data-nav="summary"]');
    assert.equal(await p.locator('#backup-banner').count(), 0);          // nothing to protect yet
    await p.click('[data-nav="settings"]');
    assert.match(await p.textContent('#last-backup'), /لم تُنشأ/);
    await c.close();
  }

  console.log('SMOKE OK');
} catch (e) {
  console.error('SMOKE FAILED:', e.message);
  if (netlog.length) console.error('Network/console log:', netlog);
  console.error('Page text at failure:', (await page.evaluate(() => document.body.innerText).catch(() => '?')).slice(0, 300));
  process.exitCode = 1;
} finally {
  if (errors.length) { console.error('Page errors:', errors); process.exitCode = 1; }
  await browser.close(); server.kill();
}
