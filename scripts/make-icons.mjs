// Renders the app icon at the sizes the manifest and iOS need. Run: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'icons');

const svg = (n) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 200 200">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f74f2"/><stop offset="1" stop-color="#0a1130"/></linearGradient></defs>
  <rect width="200" height="200" fill="url(#g)"/>
  <g fill="none" stroke-width="26" transform="rotate(-90 100 100)">
    <circle cx="100" cy="100" r="46" stroke="#fff" stroke-dasharray="170 120"/>
    <circle cx="100" cy="100" r="46" stroke="#d6f25a" stroke-dasharray="70 220" stroke-dashoffset="-175"/>
  </g></svg>`;

const browser = await chromium.launch();
for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${svg(size)}</body>`);
  await page.screenshot({ path: path.join(out, file) });
  await page.close();
}
await browser.close();
