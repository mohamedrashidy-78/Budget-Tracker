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

  console.log('SMOKE OK');
} catch (e) {
  console.error('SMOKE FAILED:', e.message);
  process.exitCode = 1;
} finally {
  if (errors.length) { console.error('Page errors:', errors); process.exitCode = 1; }
  await browser.close(); server.kill();
}
