# Arabic UI, Salary per Cycle and Category Trends Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Make the budget tracker Arabic/RTL, add per-cycle salary with percent-of-salary and remaining figures, show per-category rise/fall versus the previous cycle, and add six categories.

**Architecture:** Same static ES-module app. New pure modules (`budget.js`, `compare.js`) are unit-tested; strings live in `src/ar.js`; storage gains `salaries` plus a `migrate()` step.

**Tech Stack:** unchanged (plain JS, `node --test`, Playwright smoke).

**Spec:** `docs/2026-12-10-arabic-salary-design.md`

## Global Constraints
- Amounts are integer minor units; percentages use `Math.round` to one decimal for share-of-salary (`17.5`), whole numbers for trend badges.
- Dates are `YYYY-MM-DD` strings; no `new Date(string)`.
- All UI strings come from `src/ar.js`; `<html lang="ar" dir="rtl">`.
- Existing category ids (`family`, `groceries`, `transport`, `bills`, `medicine`, `eating-out`, `shopping`, `other`) are kept; new ids: `workout`, `gifts`, `emergency`, `gam3eya`, `installments`, `subscriptions`.
- Default currency label `ج.م`. All asset URLs stay relative.

## Review Focus
1. Salary of 0 / negative / empty is rejected; spending above salary shows the over-salary state, never negative percentages bars overflowing.
2. Trend with no previous spending (`جديد`), with previous spending but none now (▼100%), and in a future period (no badges).
3. Old stored data and old backups (English names, `EGP`, no `salaries`) load and import without losing entries.
4. Salary saved for a cycle is still found after the salary day setting changes.
5. Last day of the cycle: days left is 1, not 0; per-day figure never divides by zero.

---

### Task 1: Date helpers
**Files:** Modify `src/period.js`, `tests/period.test.js`
**Interfaces:** Produces `addDays(date: string, delta: number): string`, `daysBetween(a: string, b: string): number` (inclusive count, `a <= b`).
- [ ] **Step 1:** Add failing tests: `addDays('2026-12-31',1)==='2027-01-01'`, `addDays('2027-03-01',-1)==='2027-02-28'`, `daysBetween('2026-12-10','2026-12-10')===1`, `daysBetween('2026-12-01','2026-12-31')===31`.
- [ ] **Step 2:** `npm test` fails (not exported). **Step 3:** export the existing private `addDays`; implement `daysBetween` with UTC day arithmetic. **Step 4:** `npm test` passes. **Step 5:** commit `feat: date helpers`.

### Task 2: Budget math and category trends
**Files:** Create `src/budget.js`, `src/compare.js`, `tests/budget.test.js`, `tests/compare.test.js`
**Interfaces:**
- `percent(part: number, whole: number): number` (one decimal, `0` if whole is 0)
- `budgetStatus({salary, spent, period, today}): {spentPct, remaining, over, daysLeft, perDay}`; `daysLeft` = days from `today` to `period.end` inclusive (0 if `today > end`, whole period length if `today < start`); `perDay` = `Math.floor(remaining/daysLeft)` or `null` when `remaining <= 0` or `daysLeft === 0`
- `salaryFor(salaries: Record<string,number>, period): number | null` (entry whose key lies inside the period)
- `categoryChanges(expenses, period, startDay, today): Record<categoryId, {kind: 'up'|'down'|'same'|'new', pct: number}>`
- [ ] **Step 1: Failing tests.**
  - `percent(2000,10000)===20`, `percent(1750,10000)===17.5`, `percent(5,0)===0`
  - `budgetStatus` salary 1200000, spent 780000, period Dec 2026, today `2026-12-10` → `{spentPct:65, remaining:420000, over:false, daysLeft:22, perDay:19090}`; today `2026-12-31` → `daysLeft:1`; today `2027-01-05` → `daysLeft:0, perDay:null`; spent 1300000 → `over:true, remaining:-100000, perDay:null`
  - `salaryFor({'2026-12-01':1000000}, Dec period)===1000000`; with `{'2026-11-25':900000}` and period `2026-11-25..2026-12-24` → `900000`; none → `null`
  - `categoryChanges` with period Dec 2026, startDay 1, today `2026-12-10`: Nov 5 family 100000, Nov 20 family 500000 (outside same-days window), Dec 3 family 112000 → `{kind:'up',pct:12}`; Nov 2 groceries 80000, Dec 4 groceries 73600 → `{kind:'down',pct:8}`; Dec transport 50000 only → `{kind:'new',pct:0}`; Nov 3 bills 10000 and Dec 3 bills 10000 → `{kind:'same',pct:0}`; Nov 4 medicine 20000 only → `{kind:'down',pct:100}`; today `2027-01-15` (finished cycle) family window is full Nov (600000) → `{kind:'down',pct:81}`; today `2026-11-20` (future period) → `{}`
- [ ] **Step 2:** tests fail. **Step 3:** implement; `categoryChanges` takes the previous cycle via `shiftPeriod(period, startDay, -1)` and, when `today` is inside `period`, limits it to `prev.start .. min(addDays(prev.start, elapsed-1), prev.end)` where `elapsed = daysBetween(period.start, today)`. **Step 4:** pass. **Step 5:** commit `feat: budget math and category trends`.

### Task 3: Arabic category data, salaries storage and migration
**Files:** Create `src/ar.js` (exports `t`, `MONTHS_AR`, `TYPE_LABELS`, `ERR`); modify `src/model.js`, `src/storage.js`, `tests/model.test.js`, `tests/storage.test.js`
**Interfaces:**
- `defaultCategories()` returns 14 categories with the fixed ids above; Arabic names: العائلة، البقالة، المواصلات، الفواتير، الأدوية، أكل بره، التسوق، أخرى، تمارين، هدايا، طوارئ، جمعيات، أقساط شهرية، اشتراكات شهرية. `validateExpense` error strings become Arabic from `ERR`.
- `State` gains `salaries: Record<string, number>`; default currency `ج.م`.
- `migrate(state): State` (exported from storage.js): adds `salaries` if missing, currency `EGP`→`ج.م`, renames a category to Arabic only when its name still equals the old English default, adds missing starter categories.
- `store.setSalary(period: {start,end}, amount: number | null): void` (removes any entry inside the period, then sets key `period.start` when amount is non-null). Salary values must be positive integers; `checkState` rejects others.
- [ ] **Step 1: Failing tests:** 14 default categories with exact Arabic names/ids; fresh store has `salaries:{}` and currency `ج.م`; a stored old-format state (English names, `EGP`, no `salaries`, one expense) loads with Arabic names, 14 categories, `ج.م`, expense intact; `importJson` of that old backup returns `ok`; `setSalary(dec, 1000000)` then `salaryFor` finds it; `setSalary` for a period that already has a differently-keyed entry replaces it; `setSalary(dec,null)` clears; import with a negative salary is rejected and state unchanged.
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** `npm test` passes (update the old English-name model test). **Step 5:** commit `feat: arabic categories, salaries storage and migration`.

### Task 4: Arabic RTL interface
**Files:** Modify `index.html`, `styles.css`, `src/app.js`, `src/ui/add.js`, `src/ui/history.js`, `src/ui/settings.js`, `src/ui/summary.js`, `src/ui/period-nav.js`, `tests/e2e/smoke.mjs`
- [ ] **Step 1:** Update the smoke test to the Arabic UI: category option labels `العائلة`/`البقالة`/`المواصلات`; split error `/يساوي/`; totals `/2,000 ج\.م/`; settings messages `/مصروفات/` (category in use), `/ليس ملف نسخة/` (bad import), `/تمت استعادة/` (restored); new category name `جيم`; `.cat-name[value="العائلة"]`. Assert `document.documentElement.dir==='rtl'` and `lang==='ar'`. Run: expect FAIL.
- [ ] **Step 2:** Implement: all strings from `src/ar.js` (nav: إضافة، الملخص، السجل، الإعدادات; types: تحويل، فاتورة، كاش، أخرى), `dir="rtl"`, logical CSS properties, period arrows (previous `›` on the right, next `‹`), Arabic month names in `periodLabel` (format `25 نوفمبر 2026 – 24 ديسمبر 2026`), toast/nav mirrored. Extend `PALETTE` in summary.js to 14 colours.
- [ ] **Step 3:** `npm test && node tests/e2e/smoke.mjs` → `SMOKE OK`. **Step 4:** commit `feat: arabic rtl interface`.

### Task 5: Salary card, budget panel and trend badges
**Files:** Modify `src/ui/summary.js`, `styles.css`, `tests/e2e/smoke.mjs`
**Interfaces:** Consumes `salaryFor`, `budgetStatus`, `percent`, `categoryChanges`, `store.setSalary`, `getPeriod`. Element ids: `#salary-prompt`, `#salary-input`, `#salary-save`, `#salary-value`, `#salary-edit`, `#spent-pct`, `#remaining` (class `over` when overspent), `#days-left`, `#per-day`, `#compare-note`; per-category `.change` with class `change-up|change-down|change-same|change-new`.
- [ ] **Step 1: Failing smoke checks.** (a) In the main flow, Summary shows `#salary-prompt`; entering `10000` in `#salary-input` and clicking `#salary-save` shows `#salary-value` containing `10,000`, `#spent-pct` containing `20%`, `#remaining` containing `8,000`, and the first `.cat-item` containing `20%`; an empty or `0` salary shows an error and saves nothing; `#salary-edit` then `1000` makes `#remaining` have class `over` and text containing `تجاوزت`. (b) Fixed-clock page (`page.clock.install({time: new Date('2026-12-10T12:00:00')})`, seeded `localStorage` with startDay 1, salary `1000000` under `2026-12-01`, Nov 5 family 100000, Nov 20 family 500000, Nov 2 groceries 80000, Dec 3 family 112000, Dec 4 groceries 73600, Dec 5 transport 50000): `.change-up` appears on Family with `12%`, `.change-down` on Groceries with `8%`, Transport shows `جديد`, `#days-left` contains `22`, `#remaining` contains `7,644`, `#per-day` contains `347`.
- [ ] **Step 2:** run smoke: FAIL. **Step 3:** implement the salary card (prompt/input when unset, value + ✎ when set), the budget panel (progress bar using `.bar`), per-category `% من الراتب` (share of total when no salary) and trend badges (red up, green down). `#compare-note`: `المقارنة بنفس عدد الأيام من الدورة السابقة` mid-cycle, otherwise `المقارنة بالدورة السابقة`.
- [ ] **Step 4:** `npm test && node tests/e2e/smoke.mjs` → `SMOKE OK`. **Step 5:** commit `feat: salary per cycle, remaining and category trends`.

### Task 6: Offline cache, README, publish
**Files:** Modify `sw.js` (`CACHE='budget-v2'`, add `src/ar.js`, `src/budget.js`, `src/compare.js` to `SHELL`), `README.md`, `tests/e2e/smoke.mjs`
- [ ] **Step 1:** Smoke check: offline reload still works after the new files are added (existing check). Run first; expect FAIL if any shell file is missing from the cache list (install rejects on a 404).
- [ ] **Step 2:** Update `sw.js`, README (Arabic UI, salary per cycle). **Step 3:** all tests pass; also run the sub-path check in the scratchpad. **Step 4:** commit `chore: cache v2 and readme`.
- [ ] **Step 5 (needs owner):** merging to `main` and pushing is the owner's call; GitHub Pages deploys from `main`.
