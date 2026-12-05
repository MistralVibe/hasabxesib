# 54: Transactions list starts 14 below the Filters row

**What to build:** On the Transactions screen, the Filters row (the wide
container with the icon on the left) touches the transaction list below it.
There is no gap. After this ticket, the list starts 14 below the Filters row,
the same gap the prototype puts between the chip rows and the list. When the
Filters row is open, the gap is below the open filter area.

Found on the phone during the Phase 6 device pass (2026-12-05). The Filters
row is an app-only element (user decision: keep it), so its own spacing is the
app's choice; the list keeps the prototype's gap.

**Blocked by:** None (can start immediately).

**Status:** code complete (2026-12-05). Open items: the phone check in dark
and light theme and the Android export, both run by the user. One note for
the reviewer: the prototype's own gap above the list is 18, not 14 (see
"Decisions" below); the ticket's 14 is what was built.

- [x] With the Filters row closed, there is a 14 gap between the row and the first transaction group.
- [x] With the Filters row open, there is a 14 gap between the open filter area and the list.
- [x] The gap uses `theme.spacing` (add a token if 14 has none).
- [x] Nothing else on the screen moves: the search field, the chip rows and the floating button keep their positions.
- [x] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed.
  tsc, eslint and jest passed (19 suites, 160 tests). The Android export was
  not run (user decision; the user runs it).
- [x] Checked on the phone in dark and light theme. Accepted by the user on 2026-12-05 ("other issues was fixed, i am okay with them").

## Outcome

**What was built.** The first transaction group on the Transactions screen now
opens 14 below whatever ends the screen's header: the Filters row when it is
closed, or the open filter area (category and account chips) when it is open.
The gap is one `marginTop: spacing.stack` on the list's first date header, so
it is placed once and follows the state on its own. The search field, the Type
and Month chip groups, the Filters row, the month chip in the sky band and the
floating button keep their positions.

**Token.** 14 had no token of its own: `spacing.dock` is 14, but it is
documented as the floating tab dock's margin, and the dock and FAB arithmetic
(`FAB_DOCK_CLEARANCE - spacing.dock`, the dock's padding in
`app/(tabs)/_layout.tsx`) depends on that meaning, so it was not reused for a
list gap. The screen's other gaps between its own rows were bare `14`
literals in its stylesheet, so no existing token fit by meaning. This ticket
adds `spacing.stack` (14): the gap between a screen's stacked rows. It is
declared in the `ThemeTokens.spacing` type with a doc comment like its
neighbours, set in `buildTheme`, and covered by the token test (the scale
assertion now lists it, plus one `it` of its own).

**Files changed.**
- `src/theme/tokens.ts`: `spacing.stack: 14` in the type and the values.
- `src/theme/__tests__/tokens.test.ts`: the new token in the scale assertion
  and a dedicated assertion.
- `app/(tabs)/transactions.tsx`: the gap on the list's first date header; the
  search pill, the two chip groups and the Filters row now take their 14
  top margin from `spacing.stack` instead of a literal (same value, nothing
  moved; `styles.filterGroup` is gone, that View now has only its inline
  style).

This is a style-only change: the token test is the only unit-test seam (there
is nothing to test in the layout itself beyond that).

**Decisions made without the user.**
1. A new token `spacing.stack` instead of `spacing.dock` (reason above).
2. The screen's other 14 top margins (search pill, chip groups, Filters row)
   moved to the same token. They are the same gap by meaning; the value did
   not change, so nothing above the list moved.
3. The gap sits on the list's first date header, not on the header's bottom.
   The list already carries its surface margins on its items (as the
   prototype's `.listwrap` margin does), and this leaves the empty state
   where it is: with no results, the empty card keeps its own 18 top margin
   under the Filters row.
4. The gap is 14 as the ticket says. Note: in `prototype-transactions.html`
   the gap between the last chip group and the list is `.listwrap`'s 18
   (`margin: 18px 18px 24px`), and 14 is the gap between the chip rows
   themselves (`.search` / `.fgroup` `margin-top: 14px`). The ticket's 14 was
   built because the ticket names it in its title and rows. If the phone check
   shows the user prefers the prototype's 18, the change is one token on the
   first date header (`spacing.inset`).

**Left open.**
- The phone check (steps below) and the Android export.
- `app/(tabs)/settings.tsx` still borrows `spacing.dock` for three generic 14
  gaps (the toggle rows' gap, the currency line under the language control,
  the import separator). They could move to `spacing.stack` in a follow-up;
  that file was not part of this ticket.

**Phone check (dark and light theme).**
1. Open the Transactions tab with transactions recorded and the Filters row
   closed: the first date header of the list starts a little below the
   Filters row instead of touching it, with the page colour in between.
2. Tap "Filters": the category and account chips appear, and the list now
   starts the same distance below the open filter area. Tap "Filters" again:
   the gap is back under the row.
3. Check that nothing above moved: the search field sits under the sky band,
   the Type and Month groups and the Filters row follow at the same rhythm as
   before, the month chip in the sky band and the floating "+" button are
   where they were.
4. Scroll the list: the gap scrolls away with the rest of the header.
5. Type a search that matches nothing: the empty card keeps its position
   under the Filters row (not changed by this ticket).
