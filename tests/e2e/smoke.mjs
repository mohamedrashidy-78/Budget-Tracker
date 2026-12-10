import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8123, URL = `http://localhost:${PORT}/`;
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'allow' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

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
  await set(0, 'Family', '1500');
  await page.click('#add-line'); await set(1, 'Groceries', '300');
  await page.click('#add-line'); await set(2, 'Transport', '200');
}

try {
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // Task 6: add screen
  await addCashSplit();
  await page.click('#save');
  await page.waitForSelector('#toast');
  assert.equal(await page.inputValue('#amount'), '');
  // split that does not add up is rejected
  await addCashSplit();
  await page.locator('.split-row').nth(2).locator('.split-amt').fill('100');
  await page.click('#save');
  assert.match(await page.textContent('#error'), /add up/i);

  // Task 7: summary
  await page.click('[data-nav="summary"]');
  assert.match(await page.textContent('#total'), /2,000 EGP/);
  assert.match(await page.locator('.cat-item').first().textContent(), /Family.*1,500 EGP/);
  assert.equal(await page.locator('svg.donut').count(), 1);
  await page.click('#prev');
  await page.waitForSelector('.empty');
  assert.equal(await page.locator('svg.donut').count(), 0);

  // Task 8: history, edit, delete
  await page.reload();
  await page.click('[data-nav="history"]');
  assert.equal(await page.locator('.hist-item').count(), 1);
  assert.match(await page.locator('.hist-item').first().textContent(), /2,000 EGP/);
  await page.click('.hist-item .edit');
  assert.equal(await page.inputValue('#amount'), '2000');
  assert.equal(await page.locator('.split-row').count(), 3);
  await page.click('#split-toggle');
  await page.selectOption('#category', { label: 'Family' });
  await page.click('#save');
  await page.waitForSelector('.hist-item');
  await page.click('[data-nav="summary"]');
  assert.match(await page.locator('.cat-item').first().textContent(), /Family.*2,000 EGP/);
  assert.equal(await page.locator('.cat-item').count(), 1);

  // Task 8: settings, category protection, backup/restore
  await page.click('[data-nav="settings"]');
  await page.fill('#new-cat', 'Pharmacy'); await page.click('#add-cat');
  assert.ok(await page.locator('.cat-name[value="Pharmacy"]').count() === 1);
  await page.locator('.cat-row', { has: page.locator('.cat-name[value="Family"]') }).locator('.cat-del').click();
  assert.match(await page.textContent('#settings-msg'), /entries/i);
  await page.setInputFiles('#import', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await page.waitForFunction(() => /not a budget backup/i.test(document.getElementById('settings-msg').textContent));
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  assert.match(download.suggestedFilename(), /^budget-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupPath = await download.path();
  await page.click('[data-nav="history"]');
  page.once('dialog', (d) => d.accept());
  await page.click('.hist-item .delete');
  await page.waitForSelector('.empty');
  await page.click('[data-nav="settings"]');
  await page.setInputFiles('#import', backupPath);
  await page.waitForFunction(() => /restored/i.test(document.getElementById('settings-msg').textContent));
  await page.click('[data-nav="history"]');
  assert.equal(await page.locator('.hist-item').count(), 1);
  await page.click('[data-nav="settings"]');
  await page.fill('#start-day', '25'); await page.locator('#start-day').blur();
  await page.click('[data-nav="summary"]');
  assert.match(await page.textContent('#period-label'), /^25 /);

  // Task 9: installable + offline
  const mf = await (await page.request.get(URL + 'manifest.webmanifest')).json();
  assert.equal(mf.name, 'Budget');
  assert.equal(mf.display, 'standalone');
  assert.equal(mf.start_url, './');
  assert.equal(mf.scope, './');
  assert.ok(mf.icons.length >= 2);
  for (const sel of ['link[rel="manifest"]', 'link[rel="apple-touch-icon"]']) {
    const href = await page.getAttribute(sel, 'href');
    assert.equal((await page.request.get(new globalThis.URL(href, URL).href)).status(), 200, sel);
  }
  assert.equal(await page.getAttribute('meta[name="apple-mobile-web-app-capable"]', 'content'), 'yes');
  await page.evaluate(() => navigator.serviceWorker.ready);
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

  console.log('SMOKE OK');
} catch (e) {
  console.error('SMOKE FAILED:', e.message);
  process.exitCode = 1;
} finally {
  if (errors.length) { console.error('Page errors:', errors); process.exitCode = 1; }
  await browser.close(); server.kill();
}
