# Personal Budget Tracker: Design

Date: 2026-12-10. Status: approved by owner.

## Intent
One person (the owner) wants to know **where each salary goes**. Money starts when the salary arrives and leaves through InstaPay transfers, bills (e.g. medicine), and cash withdrawals. Some cash is spent day to day and some is kept at home for family. The goal is to see which categories take the most in a given month.

## Goals
- Log an expense quickly, mainly from a phone, right after it happens.
- Categorize every expense.
- Monthly summary chart showing spend by category, plus the total.
- Data stays private, on the owner's device, with no sign-up.

## Non-goals (v1)
- Accounts, login, multi-user, sharing.
- Cross-device sync (planned as phase B, see below).
- Bank/InstaPay import, budgets/limits, receipts, multi-currency.

## Anti-goals (a failure even if it technically works)
- Double counting cash: a withdrawal and later purchases from it must never both appear as spend.
- Slow entry. If logging takes more than a few taps, it won't get used.
- Silent data loss when browser storage is cleared.

## Key decisions (the owner's)
- **Cash counts as spent at withdrawal.** A withdrawal is an ordinary expense entry. The owner wants to see where it went, so a withdrawal can be **split across categories** (e.g. 2000 = Family 1500 + Groceries 300 + Transport 200). The split amounts must sum to the entry amount. Family cash is simply a category, not a separate balance.
- **Approach A now, B later.** A phone-friendly web app with data stored on the device. Later, add an online database and login for sync and automatic backup.

## Approaches considered
| | Trade-off |
|---|---|
| **A. Web app, on-device storage (chosen)** | Private, free, offline, instant. Data lives in one browser, so it needs export/import backup. No sync. |
| B. Web app + hosted database + login (later) | Sync and automatic backup. More setup, and finances live on a hosted service. |
| C. Google Sheets + form + chart | Fastest to start. Split entries and quick mobile entry are awkward; the chart is weak. |

## Design

**Data model**
- `Expense`: id, date, total amount, type (`transfer` | `bill` | `cash` | `other`), optional note, and one or more `lines`.
- `Line`: category, amount. Most expenses have one line. A split has several. Sum of lines = amount.
- `Category`: name, optional color.
- `Settings`: pay-cycle start day, currency label.
- Store amounts as integer minor units (piastres) to avoid rounding errors.

**Screens**
1. **Add expense** (the home screen). Amount, type, category (last-used preselected), date (defaults to today), note. A "Split" control appears for any type and is most useful for cash.
2. **Month summary.** A donut or bar chart of spend by category, the total, and a category list sorted largest first. Month navigation (previous/next).
3. **History.** The list of entries for the selected period, with edit and delete.
4. **Settings.** Manage categories, pay-cycle start day, currency, **export/import backup (JSON)**.

**Pay cycle (my call).** "Month" defaults to salary day to salary day, using the start day set in Settings, with a toggle for calendar month. A cycle starting on day 1 is the same as a calendar month.

**Stack (my call).** A static single-page app (plain HTML/CSS/JS or a very small framework), installable on a phone home screen, using IndexedDB or localStorage for storage, and a lightweight charting approach. No server. Keep storage behind a small interface so phase B can swap in a hosted database without rewriting the UI.

**Defaults (my calls).**
- Starter categories: Family, Groceries, Transport, Bills, Medicine, Eating out, Shopping, Other. All editable.
- Currency label EGP, editable.

**iPhone delivery (owner's requirement).** Must install on iPhone via Safari "Add to Home Screen" as a PWA: web app manifest, home-screen icon, standalone display, and a service worker for offline use. Hosted at a free HTTPS URL (host chosen in the plan). Note: the installed app and Safari have separate storage, so the owner should install first, then enter data; backup/import covers any move.

## Left to the builder
Exact visual style, chart library choice, validation messages, empty states, and test approach.

## Phase B (later, out of scope now)
Hosted database plus login for sync and backup. Requires a migration path from the exported JSON.

## Open items
- Salary day: unknown, so it is a setting with a default of day 1.
