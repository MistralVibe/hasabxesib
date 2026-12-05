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

**Status:** ready-for-agent

- [ ] With the Filters row closed, there is a 14 gap between the row and the first transaction group.
- [ ] With the Filters row open, there is a 14 gap between the open filter area and the list.
- [ ] The gap uses `theme.spacing` (add a token if 14 has none).
- [ ] Nothing else on the screen moves: the search field, the chip rows and the floating button keep their positions.
- [ ] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed.
- [ ] Checked on the phone in dark and light theme.
