# Budget

A private, phone-first budget tracker in Arabic (right-to-left). Log expenses (cash withdrawals can be split
across categories), enter your salary for each pay cycle, and see what percentage you've spent, what's left,
and how each category moved compared with last cycle. Installs on your iPhone. Data stays on your device.

## Salary and trends

- On the **Summary** screen, enter the salary for the current pay cycle (a new one each cycle).
- You get spending as a percentage of salary, the amount left, days left, and what you can spend per day.
- Each category shows ▲ / ▼ versus the previous cycle. Mid-cycle it compares the same number of days.

## History search and backup

- **History → Filter**: search by a single day, a range, quick ranges (today, yesterday, last 7 days, this cycle), category, note text (Arabic-tolerant) and type. Each chosen category shows its total.
- Deleting an entry offers **Undo** for a few seconds.
- The Summary screen reminds you to save a backup if none was made in 14 days (snooze: 3 days). Settings shows the date of the last backup.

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
(e.g. `budget-v3`) so installed copies pick up the update.

## Deploy

All URLs are relative, so it works from any HTTPS host or sub-path. Two free options:

- **Netlify Drop**: drag this folder onto https://app.netlify.com/drop.
- **GitHub Pages**: push to a GitHub repo, then Settings → Pages → deploy from the `main` branch root.

## Later: sync

Storage sits behind `createStore(backend)` in `src/storage.js`; a hosted database can replace
`localStorageBackend` to add sync and login. Export/import JSON is the migration path.
