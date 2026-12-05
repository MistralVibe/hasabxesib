# 53: Skipping a queued recurring payment gives feedback and can be undone

**What to build:** On the Recurring screen, a rule's upcoming dates are listed
with a "Skip" link on each. Today, tapping "Skip" removes the date from the
list at once. The user cannot see what happened and cannot undo it (found on
the phone during the Phase 6 device pass, 2026-12-05). After this ticket, the
user sees that the date was skipped, by name, and can undo it.

Proposed behaviour (a decision for the user; the app has no toast system):
the skipped date stays in the upcoming list, marked "Skipped" in the secondary
text colour, with an "Undo" link next to it. Undo removes the date from the
rule's skipped dates, so it is due again. The rule's "Next" line keeps showing
the next date that is not skipped.

**Blocked by:** None (can start immediately).

**Status:** code complete (2026-12-05). Open items: the phone check (skip, see
the result, undo) and the Android export, both run by the user.

- [x] Tapping "Skip" leaves a visible result on the screen that names the skipped date.
- [x] The user can undo a skip from the same screen, and the date is due again.
- [x] The rule's next-due line shows the first date that is not skipped.
- [x] The new strings exist in English and Russian.
- [x] Skipping still works as before for the auto-post logic (no change to `src/domain/recurring.ts` behaviour).
- [x] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed.
  tsc, eslint and jest passed (19 suites, 159 tests). The Android export was
  not run (user decision; the user runs it).
- [x] Checked on the phone: skip, see the result, undo. Accepted by the user on 2026-12-05 ("other issues was fixed, i am okay with them").

## Outcome

**What was built.** A skipped date no longer vanishes from a rule's queue on
the Recurring screen. The row stays in place, reads "Due <date> · Skipped" in
the secondary text colour, and its link becomes "Undo". Undo removes the date
from the rule's `skippedDates` (persisted through `updateRecurringRule`, the
same way skip is), so the date is due again and the row goes back to "Skip".
The rule's "Next:" line now shows the first date that is not skipped, in both
directions: it moves to the following date on skip and back on undo.

**How it works.** `src/domain/recurring.ts` gained three pure helpers and one
private one; `dueOccurrences`, `materializeDue`, `nextDueAfterMaterialize`
and `skipOccurrence` are untouched, so auto-post skips the same dates as before.
- `upcomingQueue(rule, from, count)` returns the queue as `{ date, skipped }`
  rows: the next `count` unskipped dates plus any skipped date inside that
  window, sorted by date. It reuses `upcomingOccurrences` (Home still calls it
  and gets the same dates as before).
- `nextUnskippedDueDate(rule)` walks from `nextDueDate` past skipped dates.
- `unskipOccurrence(rule, date)` removes one date from `skippedDates`.
- The queue's first-candidate expression moved into a private `queueStart`
  so both queue functions share it; behaviour is unchanged (the existing
  `upcomingOccurrences` tests still pass).

`src/stores/useDataStore.ts` gained `unskipRecurringOccurrence(ruleId, date)`,
a mirror of `skipRecurringOccurrence`. `app/recurring.tsx` renders the queue
from `upcomingQueue`, marks skipped rows, swaps the link between "Skip" and
"Undo" (one small `QueueLink` component, same `labelBold` / accent tokens as
before), and feeds `nextUnskippedDueDate(rule)` to the "Next" line.
`recurring.skipped` ("Skipped" / "Пропущено") already existed in both
dictionaries; `recurring.undo` ("Undo" / "Отменить") is new.

**Files changed:** `app/recurring.tsx`, `src/domain/recurring.ts`,
`src/domain/__tests__/recurring.test.ts` (12 new tests),
`src/stores/useDataStore.ts`, `src/i18n/en.ts`, `src/i18n/ru.ts`, this file.

**Decisions made without the user.**
- Skip and undo do not move the stored `nextDueDate`; the "Next" line derives
  the first unskipped date instead. Reason: the stored rule and the auto-post
  logic stay exactly as they were, and skip and undo are symmetric with nothing
  to migrate. A skipped future date stays in `skippedDates` after auto-post has
  advanced past it; it is harmless (outside the queue window, never shown) and
  the entries are never pruned, as before.
- The queue can show more than three rows while skipped dates sit inside the
  window (three due dates plus the skipped ones), as the proposed behaviour
  describes.
- Dates on this screen were, and stay, raw ISO strings (`Due 2026-12-12`), so
  the Undo link's accessibility label is "Undo 2026-12-12", matching the Skip
  link's existing pattern. Home formats its date with a local `dateLabel`; a
  shared date formatter for this screen would be a separate ticket.
- The queue row's text is an `accessibilityLiveRegion="polite"`, as the form's
  error texts already are, so a screen reader announces "Skipped" and the
  change back.

**Left open:** the phone check and the Android export (the user runs both).

**Phone check.**
1. Open Recurring ("Повторы") with at least one active rule.
2. Tap "Skip" on the first upcoming date. The row stays and reads
   "Due <date> · Skipped" in the secondary colour with an "Undo" link; the
   rule's "Next:" line moves to the following date; one more due date joins
   the bottom of the list.
3. Tap "Undo". The row reads "Due <date>" with "Skip" again, and "Next:" shows
   that date again.
4. Skip two or all three dates of one rule: each stays listed as "Skipped" and
   the following due dates fill the list.
5. Close and reopen the app: the skipped rows are still marked "Skipped" and
   "Undo" still works.
6. Switch the language to Russian: "Пропущено" and "Отменить".
7. Leave the app closed over a due date that was skipped: on the next start
   nothing posts for it, as before.
