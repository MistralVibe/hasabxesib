# 58: The comparison chip in the Reports pie stays inside the pie's centre

**What to build:** On the Reports screen, the spending pie's centre holds the
total, a caption and the comparison with the previous month (for example a
green "80% vs Nov", or "▲ 12% vs Nov"). The chip's ends sit on the pie's
coloured slices: it is wider than the hole is at that height (found on the
phone by the user, 2026-12-05, for December). After this ticket, the chip lies
entirely inside the hole and touches no slice, and so do the total and the
caption above it.

Cause: the pie is 168 wide with its hole inset 32, so the hole is a circle 104
wide (radius 52). The centre stacks the total figure, the caption and the chip
as ordinary rows that may each grow as wide as the hole. A row near the top or
the bottom of the circle must be narrower than the circle's diameter to stay
inside it: at 33 from the centre, the circle is only about 80 wide, and the
chip (its text plus 9 on each side) is wider than that. The prototype places
the same chip in the same place, but its ring is a thin dashed one with a much
larger hole, so it does not meet this limit.

Proposed behaviour: the centre content is limited to the widest rectangle that
fits in the hole circle for its height (or each row to the circle's width at
its own distance from the centre). The total figure and the chip already shrink
their text to fit (`adjustsFontSizeToFit`); they now shrink to a width that is
inside the circle instead of the hole's full diameter. The chip keeps one line
and its text role. If a text cannot stay legible inside the hole, say so in
the ticket with the numbers, instead of moving the chip outside the pie.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The comparison chip lies entirely inside the pie's hole: no part of it touches or covers a coloured slice, in dark and light theme.
- [ ] The total figure and the caption above the chip stay inside the hole as well, for wide totals (for example "12,345.67") and long captions.
- [ ] The chip stays on one line in the trend-chip text role and stays legible; the English and Russian texts fit (for example "80% vs Nov", "▲ 125% vs Dec" and their Russian forms).
- [ ] The limit comes from a pure, tested function in `src/domain/pie.ts` (for example the widest rectangle of a given height inside a circle, or the circle's width at a distance from its centre); the screen keeps only the pie's existing constants (size 168, hole inset 32).
- [ ] The pie's size, its hole inset, its solid slices and the rest of the Reports screen are unchanged.
- [ ] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`; the Android export is run by the user); committed to main, never pushed.
- [ ] Checked on the phone in dark and light theme, in English and Russian, on a month whose comparison chip is shown.
