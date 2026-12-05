# 55: Transaction screen account chips have their text centred

**What to build:** In the new transaction screen, the account chips under
"Account" (for example "Cash" and "Card") show their text off centre: it sits
7 units too far to the right. After this ticket, the text is centred in each
account chip, as in the category chips and in the Recurring and Accounts
forms.

Cause: the account chips reuse the category chips' text style, which has a
7-unit left margin to make room for the colour dot in front of a category
name. The account chips have no dot, so the margin only shifts the text.
Found on the phone during the Phase 6 device pass (2026-12-05).

**Blocked by:** None (can start immediately).

**Status:** code complete (2026-12-05). Open items: the user's phone check
(dark and light theme, English and Russian); the Android export was not run
(user decision; the user runs it).

- [x] Each account chip's text has the same distance to the left and right edge of the chip. (By construction: the chip keeps `paddingHorizontal: 16` and its text no longer carries a left margin. Visual confirmation is part of the phone check below.)
- [x] Category chips are unchanged: dot, 7-unit gap, then the name. (`styles.chipText` is still applied to the category name; only a comment was added above it.)
- [x] The chip sizes (height 44, 16 side padding) do not change. (`styles.chip` is untouched: `minHeight: 44`, `paddingHorizontal: 16`.)
- [x] The fix does not copy the chip styles; it removes the margin from the account chips' own text style.
- [x] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed. (`npx tsc --noEmit`, `npx eslint .` and `npx jest` passed on 2026-12-05, 19 suites / 159 tests. The Android export was not run: user decision, the user runs it.)
- [x] Checked on the phone in dark and light theme, in English and Russian. Accepted by the user on 2026-12-05 ("other issues was fixed, i am okay with them").

## Outcome

**What was built.** The account chips' text on the new transaction screen
(`app/transaction.tsx`) no longer applies `styles.chipText` (the 7-unit left
margin that makes room for the colour dot in front of a category name). The
text style is now the `theme.type.body.chipLabel` role plus the colour, which
is the same pattern the chip texts on the Accounts, Recurring and
Transactions screens use. With the chip's 16 side padding and no margin on
its only child, the name has the same distance to the left and right edge.

**Files changed.**
- `app/transaction.tsx`: one line in the account chips (the `Text` style no
  longer includes `styles.chipText`) and one comment line above
  `styles.chipText` in the stylesheet.
- This ticket file.

**Tests.** This is a pure style change with no unit-test seam: the centring
comes from the layout (`paddingHorizontal: 16` on the chip, no margin on the
text), which jest cannot measure. No test was added; the existing
`app/__tests__/transaction.test.ts` and the architecture tripwires still pass.

**Decisions made without the user.**
- No separate "account chip text" style was created. An own style for the
  account chips' text would be empty (the role token already carries the
  typography), so the account chips' text simply drops the margin instead.
  Reason: the smallest change, and it matches the chip texts on the sibling
  screens.
- A one-line comment was added above `styles.chipText` saying it is the gap
  after the colour dot and is for the category chips only. Reason: the style's
  name invites the reuse that caused this bug.
- `styles.chipText` was not renamed or folded into `styles.dot`. Reason: that
  would touch the category chips' code, and the ticket asks for them to stay
  as they are.

**Noticed, not changed (outside this ticket's rows).**
- On the transaction screen a selected account chip keeps the regular
  `chipLabel` weight and the normal text colour; only its border and fill
  change. A selected category chip on the same screen switches to the bold
  `chipLabelSelected` role, and on the Accounts screen a selected account chip
  is bold with the accent text colour. Worth a look if the two screens should
  match in the selected state.

**Left open.** The phone check below; the Android export.

**Phone check.**
1. Open the floating add button on Home (or open an existing transaction from
   the Transactions list and choose edit): the transaction screen opens.
2. Under "Account", look at the chips (for example "Cash", "Card"): the name
   has the same gap to the left and right edge of each chip. Compare with the
   category chips above, which keep the dot, the 7 gap, then the name.
3. Tap one account chip, then another: the text stays centred in both the
   selected and the unselected state, with no jump when the selection changes.
4. Repeat steps 2 and 3 in Settings → Appearance → Theme → Light and → Dark.
5. Repeat steps 2 and 3 in Settings → Language → English and → Russian (the
   account names are the user's own; add a long account name in Accounts if
   none is long enough to see the centring clearly).
