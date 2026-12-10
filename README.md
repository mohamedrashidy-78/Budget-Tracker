# Budget

A private, phone-first budget tracker. Log expenses (cash withdrawals can be split across categories),
see where each salary went, and install it on your iPhone. Data stays on your device.

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

No build step and no dependencies.

## Test

```bash
npm test                      # unit tests (node --test)
node tests/e2e/smoke.mjs      # browser smoke test (needs Playwright)
```

## Install on iPhone

1. Open the hosted HTTPS link in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open the app from the new icon. **Install first, then enter data**: the home-screen app and Safari keep
   separate storage.
4. Use **Settings → Export backup** regularly. Your data lives only on this device.

## Updating the app

The service worker caches the app for offline use. When you change any file, bump `CACHE` in `sw.js`
(e.g. `budget-v2`) so installed copies pick up the update.

## Deploy

All URLs are relative, so it works from any HTTPS host or sub-path. Two free options:

- **Netlify Drop**: drag this folder onto https://app.netlify.com/drop.
- **GitHub Pages**: push to a GitHub repo, then Settings → Pages → deploy from the `main` branch root.

## Later: sync

Storage sits behind `createStore(backend)` in `src/storage.js`; a hosted database can replace
`localStorageBackend` to add sync and login. Export/import JSON is the migration path.
