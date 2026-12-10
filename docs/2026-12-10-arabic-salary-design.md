# Arabic UI, salary per cycle, category trends: Design addendum

Date: 2026-12-10. Status: approved by owner. Extends `2026-12-10-budget-tracker-design.md`.

## Intent
The owner wants to know how much of each pay cycle's salary is spent and left, how each category is trending, in Arabic.

## Requirements (owner's words, decided in conversation)
1. **Salary per pay cycle.** Salary is entered separately for each cycle (it changes month to month). Show: total spent as % of salary, each category as % of salary, remaining amount, days left in the cycle, and remaining per day. "End of the month" means the end of the pay cycle.
2. **Category trend.** Each category shows how much it rose or fell compared with the previous cycle (▲ / ▼ percent; "جديد" if it had no spending before). Mid-cycle, compare against the *same number of days* of the previous cycle; for a finished cycle, compare against the full previous cycle.
3. **Arabic.** Whole UI Arabic and right-to-left. Arabic only (no language switch). Digits stay 0-9; Arabic digits still accepted when typing. Default currency label `ج.م`.
4. **New categories:** تمارين، هدايا، طوارئ، جمعيات (owner wrote "جميعات"; assumed typo), أقساط شهرية، اشتراكات شهرية. Original eight get Arabic names.

## Decisions (my calls, flagged to the owner)
- Salary is stored in `state.salaries` as `{ "<cycle start YYYY-MM-DD>": minorUnits }`. A cycle's salary is whichever entry's key falls inside the cycle (survives a later change of salary day).
- Missing salary: summary works as before (shares of total spent), plus a prompt to enter it.
- Spending above salary: remaining shows in red as "تجاوزت الراتب بمقدار ...".
- Rise in spending is coloured as a warning (red), fall as good (green).
- Existing stored data is migrated on load/import: starter category ids keep their ids and get Arabic names (only if still the English default), missing new categories are added, currency `EGP` becomes `ج.م`, `salaries` defaults to `{}`.
- Service-worker cache bumped to `budget-v2` so installed copies update.

## Non-goals
Language switch, salary income history chart, budgets per category, Arabic-Indic digit display.
