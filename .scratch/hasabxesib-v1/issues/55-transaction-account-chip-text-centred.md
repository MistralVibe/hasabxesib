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

**Status:** ready-for-agent

- [ ] Each account chip's text has the same distance to the left and right edge of the chip.
- [ ] Category chips are unchanged: dot, 7-unit gap, then the name.
- [ ] The chip sizes (height 44, 16 side padding) do not change.
- [ ] The fix does not copy the chip styles; it removes the margin from the account chips' own text style.
- [ ] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed.
- [ ] Checked on the phone in dark and light theme, in English and Russian.
