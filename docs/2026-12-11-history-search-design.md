# History search, backup reminder, undo delete: Design addendum (round 1)

Date: 2026-12-11. Status: approved by owner. Extends the earlier design documents.

## Roadmap (owner's order)
1. Round 1 (this doc): history search with per-category totals, backup reminder, undo after delete.
2. Round 2: repeating monthly entries (amounts editable each month, pre-filled with last month's) and "remaining after commitments".
3. Round 3: sharing between two phones with one shared login (online database).

## Search in السجل
- A "بحث وتصفية" button under the period bar opens a filter panel; a badge shows how many filters are active; "مسح الكل" clears them. Filters are kept in memory only (reset on reload). All filters combine (AND).
- **Date:** quick buttons اليوم، أمس، آخر 7 أيام (today and the 6 days before), هذه الدورة (clears the date filter, back to the cycle view); a single-day input; a from/to range (either end may be empty). Any date filter hides the period arrows and searches all entries.
- **Category:** multi-select; an entry matches if any of its lines is in a chosen category.
- **Notes:** substring match, forgiving for Arabic: ignores diacritics and tatweel, treats أ إ آ ا alike, ى = ي, ة = ه, Arabic-Indic digits = 0-9, case-insensitive.
- **Type:** تحويل، فاتورة، كاش، أخرى (multi-select).
- **Results (shown only when a filter is active):** "N مصروفات · الإجمالي X"; then a row per category with entry count and total. With categories selected: one row per selected category (0 if no match), largest first; with none selected: every category present in the results, largest first. Split entries count each line toward its own category, so rows add up to the grand total. Category filter: totals and each entry's displayed amount count only the matching lines, with "من X" (of X) in small text when the entry is bigger.
- Entries stay editable/deletable from results; no results shows "لا توجد نتائج مطابقة".

## Backup reminder
- Banner on the Summary screen when there is at least one entry and the last backup is more than 14 days ago or never. Buttons: "تصدير الآن" (runs the same export as Settings) and "لاحقًا" (hides it for 3 days).
- "Last backup" date shown in Settings. The last-backup and snooze dates are stored outside the exported data.
- Export runs through the iPhone share sheet where available, else downloads (existing behaviour).

## Undo after delete
After deleting an entry (the confirmation stays), a "تراجع" button appears in the toast for 6 seconds and restores the entry.

## Decisions (my calls, flagged to the owner)
14 days, 3 days, 6 seconds; forgiving Arabic matching; filters not persisted; the delete confirmation is kept.

## Non-goals
Amount-range filter, saving searches, round 2 and round 3 features.
