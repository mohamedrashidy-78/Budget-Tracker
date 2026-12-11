# History Search, Backup Reminder and Undo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Add History search (dates, categories, notes, type) with per-category totals, a backup reminder, and undo after delete.

**Architecture:** Pure logic in `src/search.js` and `src/backup.js` (unit tested); UI in `src/ui/history.js`, a new `src/ui/backup.js` (shared export action) and the Summary banner; toast gains an action button. No data-model change.

**Tech Stack:** unchanged.

**Spec:** `docs/2026-12-11-history-search-design.md`

## Global Constraints
- Amounts are integer minor units; dates are `YYYY-MM-DD` strings; all text from `src/ar.js`; RTL.
- Filters are in-memory only; backup dates live in `localStorage` keys `budget.lastBackup` and `budget.backupSnooze`, never in the exported state.
- Service-worker cache must list every new file (cache name `budget-v3`).
- No new dependencies; all URLs relative.

## Review Focus
1. Search with no matches, a category with zero matches, and a split entry matched by only one of its lines (partial amount shown, totals add up).
2. Dates: a one-sided range (only from, or only to), single day equal to range, `آخر 7 أيام` crossing a month boundary.
3. Arabic note search: `صيدليه` finds `صيدلية`; diacritics and alef variants; Arabic-Indic digits.
4. Backup banner edge days: exactly 14 days (hidden) vs 15 (shown); snooze expiry; no entries (hidden); localStorage blocked (no crash).
5. Undo restores the same entry (same id, date, lines) and cannot duplicate it on a double tap.

---

### Task 1: Search logic
**Files:** Create `src/search.js`, `tests/search.test.js`
**Interfaces (produces):**
- `Filters = {from: string, to: string, categoryIds: string[], text: string, types: string[]}`; `emptyFilters(): Filters` (`''` / `[]` = unset)
- `activeFilterCount(f: Filters): number` (date counts 1 if from or to; categories, text, types 1 each)
- `normalizeArabic(s: string): string`
- `filterExpenses(expenses: Expense[], f: Filters): Expense[]`
- `searchResults(expenses, f): {entries: {expense: Expense, matchAmount: number}[], count: number, total: number, byCategory: {categoryId: string, amount: number, count: number}[]}` (entries newest first; `matchAmount` = sum of matching lines, i.e. only lines in the selected categories when any are selected; `byCategory` as in the design, `count` = entries having a line in that category)
- `quickRange(kind: 'today'|'yesterday'|'last7'|'cycle', today: string): {from, to} | null` (`cycle` → `null`)
- [ ] **Step 1: Failing tests.** Seed: e1 `2026-12-02` cash gifts 120000 note `هدية أحمد`; e2 `2026-12-05` transfer groceries 80000; e3 `2026-12-05` cash split family 150000 + groceries 30000 note `سحب`; e4 `2026-12-09` bill emergency 85000 note `صيدلية`; e5 `2026-11-20` cash gifts 50000.
  - `normalizeArabic('أحمد')===normalizeArabic('احمد')`; `'صيدلية'` equals `'صيدليه'`; `'مَدْرَسَة'` equals `'مدرسه'`; `'ABC'`→`'abc'`; `'٣'`→`'3'`
  - `filterExpenses`: from `2026-12-05` to `2026-12-09` → e2,e3,e4; only `from:'2026-12-09'` → e4; only `to:'2026-11-30'` → e5; text `'صيدليه'` → e4; types `['cash']` → e1,e3,e5; categoryIds `['groceries']` → e2,e3; combination categoryIds `['gifts']` + types `['cash']` + from `2026-12-01` → e1
  - `searchResults` with from `2026-12-04`, to `2026-12-10`: `count 3`, `total 345000`, `byCategory` = family 150000 (1), groceries 110000 (2), emergency 85000 (1); entries order e4,e2,e3 (date desc, then id desc)
  - same range with `categoryIds:['groceries']`: `count 2`, `total 110000`, e3 `matchAmount 30000` while `expense.amount 180000`, `byCategory` = `[groceries 110000 (2)]`
  - `categoryIds:['groceries','shopping']` → rows groceries 110000 and `shopping` `amount 0, count 0`
  - no matches → `{entries:[], count:0, total:0, byCategory:[]}`
  - `quickRange('today','2026-12-10')` → `2026-12-10..2026-12-10`; `'yesterday'` → `2026-12-09..2026-12-09`; `'last7'` → `2026-12-04..2026-12-10`; `quickRange('last7','2027-01-03')` → `2026-12-28..2027-01-03`; `'cycle'` → `null`
  - `activeFilterCount` is 0 for empty, 4 when all four groups set (even if both from and to are set)
- [ ] **Step 2:** `npm test` fails. **Step 3:** implement (reuse `addDays` from `src/period.js`). **Step 4:** passes. **Step 5:** commit `feat: search logic`.

### Task 2: Backup reminder logic
**Files:** Create `src/backup.js`, `tests/backup.test.js`
**Interfaces (produces):** `shouldShowBackupBanner({today, lastBackup, snoozedUntil, hasEntries}): boolean`; `snoozeUntil(today: string): string` (today + 3 days); `readBackupInfo(): {lastBackup: string|null, snoozedUntil: string|null}`, `markBackup(date: string): void`, `snoozeBanner(today: string): void` (these three wrap `localStorage` in try/catch and never throw).
- [ ] **Step 1: Failing tests:** no entries → `false`; entries and `lastBackup:null` → `true`; `lastBackup '2026-11-26'` on `2026-12-10` (14 days) → `false`; `'2026-11-25'` (15 days) → `true`; `snoozeUntil('2026-12-10')==='2026-12-13'`; `snoozedUntil '2026-12-13'` hides on `2026-12-12` and shows on `2026-12-13` (when otherwise due); with `globalThis.localStorage` throwing, `readBackupInfo()` returns `{lastBackup:null, snoozedUntil:null}` and `markBackup`/`snoozeBanner` do not throw.
- [ ] **Step 2:** fail. **Step 3:** implement with `daysBetween` from `src/period.js` (days since = `daysBetween(last, today) - 1`). **Step 4:** pass. **Step 5:** commit `feat: backup reminder logic`.

### Task 3: Toast with action, undo after delete
**Files:** Modify `src/ui/dom.js` (`toast(text, opts?)`), `src/ar.js`, `src/ui/history.js`, `tests/e2e/smoke.mjs`
**Interfaces:** `toast(text: string, opts?: {actionLabel?: string, onAction?: () => void, ms?: number}): void`; the action button has id `toast-action`. `t.history.deleted = 'تم حذف المصروف'`, `t.history.undo = 'تراجع'`.
- [ ] **Step 1: Failing smoke check** (frozen clock 2026-12-10, seeded state from Task 4's seed): History → delete the `2026-12-09` entry (accept the confirm) → `#toast-action` shows `تراجع` and the list drops to 3 items for the cycle; click it → the same entry is back (4 items, same amount and category); double-clicking the action restores it once (still 4).
- [ ] **Step 2:** fails. **Step 3:** implement: delete keeps its confirm; the undo closure re-inserts the removed expense object (same id) only if no expense with that id exists. Toast lasts 6000 ms with an action. **Step 4:** smoke passes. **Step 5:** commit `feat: undo after delete`.

### Task 4: Search UI
**Files:** Modify `src/ui/history.js`, `src/ar.js`, `styles.css`, `tests/e2e/smoke.mjs`
**Interfaces:** Consumes `searchResults`, `quickRange`, `emptyFilters`, `activeFilterCount`, `getPeriod`, `periodBar`. Element ids/attrs: `#filter-toggle` (shows badge `#filter-count` when > 0), panel with `[data-range="today|yesterday|last7|cycle"]`, `#day-input`, `#from-input`, `#to-input`, `[data-cat="<id>"]` (aria-pressed), `#note-search`, `[data-ftype="<type>"]` (aria-pressed), `#clear-filters`; results: `#result-summary`, `.cat-total` rows, `.hist-item` entries (a `.of-total` span "من X" when partial), `.empty` for no results. Filter state is module-level in `history.js`. With a date filter active the period bar is hidden and all entries are searched; with no filters the screen behaves as before and shows no summary.
- [ ] **Step 1: Failing smoke checks** (fixed clock 2026-12-10, startDay 1, seed = Task 1's five entries with matching categories): no filters → 4 items (December); `today` → `.empty`; `last7` → 3 items, `#result-summary` contains `3 مصروفات` and `3,450`, first `.cat-total` contains `العائلة` and `1,500`, second contains `البقالة`, `1,100` and `2 مصروفات`; `#day-input` `2026-12-05` → 2 items, summary contains `2,600`; from `2026-11-01` to `2026-12-31` → 5 items (period bar hidden); with that range, click `[data-cat="groceries"]` → 2 items, summary `1,100`, the split entry shows `300` and `من 1,800`; also click `[data-cat="shopping"]` → a `.cat-total` row for it shows `0`; clear, fill `#note-search` with `صيدليه` → 1 item; `[data-ftype="cash"]` + wide range → 3 items; `#clear-filters` → 4 items and `#filter-count` not visible; editing an entry from results keeps the filters.
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** pass (unit + smoke). **Step 5:** commit `feat: history search with category totals`.

### Task 5: Backup reminder UI
**Files:** Create `src/ui/backup.js`; modify `src/ui/settings.js`, `src/ui/summary.js`, `src/ar.js`, `tests/e2e/smoke.mjs`
**Interfaces:** `exportBackup(store): Promise<'shared'|'downloaded'|'cancelled'>` (moves the share/download logic out of settings; on `shared` or `downloaded` it calls `markBackup(todayStr())`); banner `#backup-banner` with `#backup-now`, `#backup-later` shown on Summary when `shouldShowBackupBanner`; Settings shows `#last-backup` (date, or `لم تُنشأ نسخة بعد`).
- [ ] **Step 1: Failing smoke checks** (fixed clock 2026-12-10, seeded entries): no backup info → banner visible; `#backup-later` hides it, and it stays hidden after reload; with `budget.lastBackup='2026-12-01'` (9 days) hidden; with `'2026-11-20'` (20 days) visible; clicking `#backup-now` triggers a download (or the share stub), hides the banner and Settings `#last-backup` contains `2026-12-10`; an empty app shows no banner.
- [ ] **Step 2:** fail. **Step 3:** implement and make Settings use the shared `exportBackup`. **Step 4:** pass. **Step 5:** commit `feat: backup reminder`.

### Task 6: Offline cache, docs, verification, publish branch
**Files:** Modify `sw.js` (`CACHE='budget-v3'`, add `src/search.js`, `src/backup.js`, `src/ui/backup.js`), `README.md`
- [ ] **Step 1:** the existing smoke check "every loaded file is in the offline cache" must use cache name `budget-v3` (update it) and fail first. **Step 2:** update `sw.js`, README (search and backup notes). **Step 3:** `npm test`, smoke (3 runs), the scratchpad no-errors run, sub-path offline check all pass. **Step 4:** commit `chore: cache v3 and readme`.
- [ ] **Step 5:** push the branch to GitHub. Merging to `main` (which deploys to the phone) is the owner's call.
