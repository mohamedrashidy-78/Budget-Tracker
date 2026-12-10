# Budget Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first web app, installable on iPhone, for logging expenses (with split-across-categories entries) and viewing a per-category summary for each pay cycle.

**Architecture:** Static single-page app, plain ES modules, no build step, no runtime dependencies. Pure logic modules in `src/` (money, model, period, summary, storage) are unit-tested with Node's built-in runner. UI modules in `src/ui/` render into one root element and are checked by a Playwright smoke test. State lives in `localStorage` behind a small store interface so a hosted database can replace it later.

**Tech Stack:** HTML/CSS/JavaScript (ES modules), `node --test`, Playwright (pre-installed) for smoke tests, hand-written SVG donut chart.

**Spec:** `docs/2026-12-10-budget-tracker-design.md`

## Global Constraints

- No build step and no runtime dependencies; every file is served as-is.
- Amounts are integers in minor units (piastres), never floats. Display currency label defaults to `EGP`.
- Dates are `"YYYY-MM-DD"` strings in local time. Never parse them with `new Date(string)`.
- All asset URLs and the service worker scope are **relative** (the app may be hosted under a sub-path such as `/repo/`).
- Mobile first: usable at 375px width, tap targets at least 44px, inputs at least 16px font (prevents iOS zoom).
- Pay-cycle start day is a setting, default `1`. "Calendar month" mode equals start day 1.
- Starter categories, exactly: Family, Groceries, Transport, Bills, Medicine, Eating out, Shopping, Other.
- Expense types: `transfer`, `bill`, `cash`, `other`.
- Must install on iPhone Safari 16+ via Add to Home Screen (manifest, standalone display, apple-touch-icon, service worker offline).
- Cash is counted as spent at withdrawal. A split's lines must sum exactly to the entry amount.

## Review Focus

1. Amount typed with Arabic-Indic digits (`٢٠٠٠`), thousands separators (`1,500`) or Arabic separators is parsed correctly, and `19.99` becomes exactly `1999`.
2. Pay-cycle start day 29–31 in short months (February), and the December to January year rollover, give correct period bounds.
3. Importing a corrupt or foreign JSON file must not overwrite existing data.
4. A split with lines that do not sum to the total, or with zero or negative lines, is rejected; floating-point sums never leak in.
5. Deleting a category that has expenses must not orphan them.

---

## File Structure

```
index.html            shell, nav, <div id="app">, PWA meta tags
styles.css            all styling
manifest.webmanifest  PWA manifest
sw.js                 service worker (cache app shell)
icons/                icon-192.png, icon-512.png, apple-touch-icon.png (180)
src/money.js          parseAmount, formatAmount
src/model.js          defaultCategories, newId, validateExpense
src/period.js         periodFor, shiftPeriod
src/summary.js        summarize
src/storage.js        createStore, localStorageBackend
src/app.js            mount(root, store): nav + screen switching, SW registration
src/ui/add.js         renderAdd
src/ui/summary.js     renderSummary (donut chart + list)
src/ui/history.js     renderHistory
src/ui/settings.js    renderSettings
tests/*.test.js       unit tests (node --test)
tests/e2e/smoke.mjs   Playwright smoke test
README.md             run, test, install on iPhone, deploy
```

---

### Task 1: Project setup and money parsing

**Files:**
- Create: `package.json` (`"type": "module"`, script `test`: `node --test tests/`), `src/money.js`, `tests/money.test.js`
- Run `git init` in `/home/user/budget-tracker` and commit the existing `docs/`.

**Interfaces:**
- Produces: `parseAmount(input: string): number | null` (minor units; `null` if invalid); `formatAmount(minor: number, currency: string): string`.

- [ ] **Step 1: Write failing tests** in `tests/money.test.js`:
  - `parseAmount("1500") === 150000`, `parseAmount("1,500.50") === 150050`, `parseAmount("19.99") === 1999`, `parseAmount("٢٠٠٠") === 200000`, `parseAmount("١٬٥٠٠٫٥") === 150050`, `parseAmount(" 20 ") === 2000`
  - `null` for `""`, `"abc"`, `"-5"`, `"0"`, `"1.234"`, `"1.2.3"`
  - `formatAmount(150050, "EGP") === "1,500.50 EGP"`, `formatAmount(150000, "EGP") === "1,500 EGP"`, `formatAmount(5, "EGP") === "0.05 EGP"`
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `src/money.js`. Parse by string manipulation only (map Arabic-Indic digits and separators to ASCII, strip thousands commas, split on the decimal point); never multiply a float by 100.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat: money parsing and formatting`.

### Task 2: Expense model and validation

**Files:** Create `src/model.js`, `tests/model.test.js`

**Interfaces:**
- Types: `Category = {id: string, name: string}`; `Line = {categoryId: string, amount: number}`; `Expense = {id: string, date: string, amount: number, type: 'transfer'|'bill'|'cash'|'other', note: string, lines: Line[]}`.
- Produces: `defaultCategories(): Category[]` (the eight starter names, ids are lowercase slugs e.g. `eating-out`); `newId(): string`; `validateExpense(e: Expense, categoryIds: string[]): {ok: true} | {ok: false, error: string}`.

- [ ] **Step 1: Write failing tests** for `validateExpense`: a single-line expense is ok; a 3-line split summing to the total is ok; sum mismatch (`1500+300+100` vs `2000`) not ok; a zero-amount line, a negative line, a non-integer amount (`1.5`), empty `lines`, unknown `categoryId`, invalid date (`"2026-02-30"`, `"12/10/2026"`), unknown `type` are each not ok. Also `defaultCategories().map(c => c.name)` equals the exact starter list.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `src/model.js`. Calendar-validate the date (reject impossible dates).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: expense model and validation`.

### Task 3: Pay-cycle periods

**Files:** Create `src/period.js`, `tests/period.test.js`

**Interfaces:**
- Produces: `periodFor(date: string, startDay: number): {start: string, end: string}` (both inclusive); `shiftPeriod(period: {start,end}, startDay: number, delta: -1 | 1): {start, end}`. `startDay` is 1–31; in months shorter than `startDay`, the cycle starts on that month's last day.

- [ ] **Step 1: Write failing tests:**
  - `periodFor("2026-12-10", 1)` → `2026-12-01`..`2026-12-31`
  - `periodFor("2026-12-10", 25)` → `2026-11-25`..`2026-12-24`
  - `periodFor("2026-12-25", 25)` → `2026-12-25`..`2027-01-24` (year rollover)
  - `periodFor("2027-02-15", 31)` → `2027-01-31`..`2027-02-27`
  - `periodFor("2027-02-28", 31)` → `2027-02-28`..`2027-03-30`
  - `shiftPeriod({start:"2026-12-25",end:"2027-01-24"}, 25, -1)` → `2026-11-25`..`2026-12-24`; `+1` → `2027-01-25`..`2027-02-24`
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement with integer date arithmetic on `(year, month, day)`; no `Date` string parsing. `shiftPeriod` derives the new period from the day before `start` (delta −1) or the day after `end` (delta +1).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: pay-cycle periods`.

### Task 4: Summary

**Files:** Create `src/summary.js`, `tests/summary.test.js`

**Interfaces:**
- Consumes: `Expense`, period from Task 3.
- Produces: `summarize(expenses: Expense[], period: {start,end}): {total: number, byCategory: {categoryId: string, amount: number}[]}`; `byCategory` sorted by amount descending; each split line counts toward its own category.

- [ ] **Step 1: Write failing tests:** a single-line expense plus a 3-line cash split gives correct per-category sums and total, sorted descending; expenses dated one day before `start` and after `end` are excluded; entries dated exactly on `start` and `end` are included; no expenses → `{total: 0, byCategory: []}`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `src/summary.js` (string comparison on `YYYY-MM-DD` is valid for bounds).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: period summary`.

### Task 5: Storage, backup and category management

**Files:** Create `src/storage.js`, `tests/storage.test.js`

**Interfaces:**
- Types: `State = {version: 1, categories: Category[], expenses: Expense[], settings: {startDay: number, currency: string, mode: 'cycle'|'calendar'}}`; `Backend = {get(): string | null, set(value: string): void}`.
- Produces:
  - `createStore(backend: Backend): Store`, where `Store` has:
    - `getState(): State`
    - `update(fn: (draft: State) => void): void` (applies to a copy, persists, then swaps in; if `backend.set` throws, the error propagates and the in-memory state is unchanged)
    - `exportJson(): string`
    - `importJson(text: string): {ok: true} | {ok: false, error: string}`
    - `deleteCategory(id: string): {ok: true} | {ok: false, error: string}` (refused if any expense line uses it)
  - `localStorageBackend(key = "budget.v1"): Backend`.
- Empty backend yields default state: `defaultCategories()`, `startDay: 1`, `currency: "EGP"`, `mode: "cycle"`. If stored text is not valid JSON, copy it to `"budget.v1.corrupt"` and start with defaults.

- [ ] **Step 1: Write failing tests** using an in-memory fake backend: defaults on empty; `update` persists and a second `createStore` on the same backend sees it; failing `set` leaves `getState()` unchanged and throws; `exportJson` → `importJson` round-trips equal; `importJson("not json")`, `importJson('{"a":1}')`, and valid shape with an invalid expense each return `{ok:false}` and leave state unchanged; `deleteCategory` on a used category returns `{ok:false}` and on an unused one removes it.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `src/storage.js`. `importJson` must validate every expense with `validateExpense` before replacing state.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: storage with backup import/export`.

### Task 6: App shell and Add screen

**Files:** Create `index.html`, `styles.css`, `src/app.js`, `src/ui/add.js`, `tests/e2e/smoke.mjs`

**Interfaces:**
- Consumes: `createStore`, `localStorageBackend`, `parseAmount`, `validateExpense`, `newId`.
- Produces: `mount(root: HTMLElement, store: Store): void` (bottom nav with Add / Summary / History / Settings; Add is the default screen); screen functions share the signature `renderX(root: HTMLElement, store: Store, nav: (screen: 'add'|'summary'|'history'|'settings') => void): void`; `renderAdd` as described. `index.html` loads `src/app.js` as a module and calls `mount(document.getElementById("app"), createStore(localStorageBackend()))`.

- [ ] **Step 1: Write the smoke test** `tests/e2e/smoke.mjs` (Playwright chromium, 375×812 viewport, server started with `python3 -m http.server 8123` from the project root): open the app; enter amount `2000`, type Cash, tap Split, set lines Family `1500`, Groceries `300`, Transport `200`; Save. Assert a confirmation is shown and the form resets (amount cleared, last-used category retained). Also assert that saving a split that sums to `1900` shows an error and saves nothing. Print `SMOKE OK` on success. Test uses `localStorage` clean state per run.
- [ ] **Step 2:** Run `node tests/e2e/smoke.mjs`. Expected: FAIL (no app yet).
- [ ] **Step 3:** Implement the shell and `renderAdd`: amount, type, category (last-used preselected), date (default today, local), note, and a Split control that turns the form into editable category/amount rows with a live "remaining" figure. Validate with `parseAmount` and `validateExpense`; show errors inline.
- [ ] **Step 4:** Run `node tests/e2e/smoke.mjs`. Expected: `SMOKE OK`.
- [ ] **Step 5:** Commit `feat: app shell and add-expense screen`.

### Task 7: Summary screen with donut chart

**Files:** Create `src/ui/summary.js`; modify `src/app.js` (route), `tests/e2e/smoke.mjs`

**Interfaces:**
- Consumes: `periodFor`, `shiftPeriod`, `summarize`, `formatAmount`.
- Produces: `renderSummary(root, store, nav)`. Shows the current period label, previous/next buttons, total, an SVG donut (hand-written arcs, one color per category, colors stable per category id), and a list sorted largest first with amount and percentage. Empty period shows an explicit empty state instead of a chart. Mode `calendar` uses start day 1.

- [ ] **Step 1: Extend the smoke test:** after the Task 6 entry, open Summary; assert total text `2,000 EGP`, the list shows Family `1,500 EGP` first, an `<svg>` donut is present; tap previous period and assert the empty state text appears.
- [ ] **Step 2:** Run the smoke test. Expected: FAIL.
- [ ] **Step 3:** Implement `src/ui/summary.js` and route it in `app.js`.
- [ ] **Step 4:** Run the smoke test. Expected: `SMOKE OK`.
- [ ] **Step 5:** Commit `feat: monthly summary chart`.

### Task 8: History and Settings

**Files:** Create `src/ui/history.js`, `src/ui/settings.js`; modify `src/app.js`, `tests/e2e/smoke.mjs`

**Interfaces:**
- `renderHistory`: entries for the selected period (same period navigation as Summary), newest first; each row shows date, type, note, amount, categories; Edit (reuses the Add form prefilled, saving replaces the entry) and Delete (with confirm).
- `renderSettings`: add/rename/delete categories (delete uses `store.deleteCategory` and shows its error), pay-cycle start day (1–31), mode toggle cycle/calendar, currency label, **Export backup** (downloads `budget-backup-YYYY-MM-DD.json`) and **Import backup** (file picker, shows the error from `importJson` and leaves data intact on failure).

- [ ] **Step 1: Extend the smoke test:** History lists the 2000 entry; edit it to a single Family line and see Summary update; delete it and see the empty state. In Settings, try deleting `Family` after adding an entry and assert the refusal message; import `{"a":1}` and assert an error and unchanged entries; export then import the exported file and assert entries are restored.
- [ ] **Step 2:** Run the smoke test. Expected: FAIL.
- [ ] **Step 3:** Implement both screens and route them.
- [ ] **Step 4:** Run the smoke test. Expected: `SMOKE OK`.
- [ ] **Step 5:** Commit `feat: history editing and settings with backup`.

### Task 9: PWA installability and offline

**Files:** Create `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png` (180×180); modify `index.html`, `src/app.js`, `tests/e2e/smoke.mjs`

**Interfaces:** Manifest has name `Budget`, `display: "standalone"`, `start_url: "./"`, `scope: "./"`, the two icons, theme/background colors. `index.html` adds the manifest link, `apple-touch-icon`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, and `viewport-fit=cover`. `sw.js` pre-caches the app shell (all files in the File Structure) under a versioned cache name and serves cache-first; `app.js` registers it with a relative path. Icons are generated by rendering a simple SVG in Playwright and screenshotting at each size (script kept in `scripts/make-icons.mjs`).

- [ ] **Step 1: Extend the smoke test:** the manifest is reachable and has the required fields; after the first load, wait for the service worker to be active, set the context offline, reload, and assert the app still renders and previously saved entries are present.
- [ ] **Step 2:** Run the smoke test. Expected: FAIL.
- [ ] **Step 3:** Implement the manifest, service worker, registration, meta tags, and generate the icons.
- [ ] **Step 4:** Run the smoke test. Expected: `SMOKE OK`. Also serve the app from a sub-path (e.g. copy to a temp `site/budget/` folder) and confirm it loads and works offline there, to prove URLs are relative.
- [ ] **Step 5:** Commit `feat: installable offline PWA`.

### Task 10: README and deployment

**Files:** Create `README.md`

- [ ] **Step 1:** Write the README: how to run locally (`python3 -m http.server`), run tests (`npm test`, `node tests/e2e/smoke.mjs`), how to install on iPhone (Safari → Share → Add to Home Screen, install before entering data, use Export backup regularly), and how to bump the service-worker cache version when files change.
- [ ] **Step 2: Hosting (needs the owner).** Present two free options and publish with the one they pick: GitHub Pages (needs their GitHub repo and a push) or Netlify Drop (they drag the project folder onto the page). Do not publish anywhere without their go-ahead. Give them the final HTTPS link.
- [ ] **Step 3:** Ask the owner to open the link in iPhone Safari, add it to the home screen, log one test entry, and confirm it works offline (airplane mode). Fix anything they report.
- [ ] **Step 4:** Commit `docs: readme and deployment notes`.
