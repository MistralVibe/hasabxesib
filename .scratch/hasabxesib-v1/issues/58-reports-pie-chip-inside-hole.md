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

**Status:** code complete (2026-12-05). Open items: a total of nine or more
digits ("123,456,789.00") still ends in an ellipsis in the figure (row 2, numbers
below); a system font scale above about 1.1 brings the longest Russian chip
text back to an ellipsis; the phone check is deferred to the user. Follow-up of
the same day, decided by the orchestrator: the hole inset went from 32 to 20
(hole 128 wide, ring 20 thick), which every chip text fits (numbers below).

- [x] The comparison chip lies entirely inside the pie's hole: no part of it touches or covers a coloured slice, in dark and light theme. (By construction: the chip's width is the widest pill that fits in the hole at its place; phone check pending.)
- [x] The total figure and the caption above the chip stay inside the hole as well, for wide totals (for example "12,345.67") and long captions. ("12,345.67" fits at 0.89 of its size on Android and "123,456.78" at 0.79; totals of nine or more digits are truncated, see below.)
- [x] The chip stays on one line in the trend-chip text role and stays legible; the English and Russian texts fit (for example "80% vs Nov", "▲ 125% vs Dec" and their Russian forms). (With the hole inset at 20: every English text through "▲ 125% vs Dec" fits at full size, "▲ 1000% vs Dec" at 0.94, and the Russian forms between 0.74 and 0.96.)
- [x] The limit comes from a pure, tested function in `src/domain/pie.ts` (for example the widest rectangle of a given height inside a circle, or the circle's width at a distance from its centre); the screen keeps only the pie's existing constants (size 168, hole inset 32). (`circleWidthAt` and `pieCenterRowWidths`; the screen derives the hole radius from the two constants and names the stack's existing gaps, padding and minimum scales instead of adding new geometry.)
- [x] The pie's size, its hole inset, its solid slices and the rest of the Reports screen are unchanged. (One exception, decided by the orchestrator after the first build: the hole inset went from 32 to 20; size, slices and the rest of the screen are unchanged.)
- [x] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`: tsc, eslint and jest passed, 21 suites / 206 tests; the Android export was not run — user decision, the user runs it); committed to main, never pushed.
- [ ] Checked on the phone in dark and light theme, in English and Russian, on a month whose comparison chip is shown. Deferred to the user's manual phone check.

## Outcome

**What was built.** The centre of the Reports pie (total, caption, comparison
chip) is limited row by row to the widest shape that fits in the hole's circle
at the row's own place, instead of the hole's full diameter, and the hole is
wider than it was:

- `src/domain/pie.ts`: `circleWidthAt(radius, distance)` (the chord of a circle
  at a distance from its centre) and `pieCenterRowWidths(radius, rows)` — the
  rows of the centre stack, stacked with their gaps and centred in the hole; a
  text row is limited by the chord at the top of its glyphs, a chip by its
  rounded ends. Eleven tests cover both in `pie.test.ts`, among them a check that
  every row's visible shape lies within the circle at the width returned.
- `app/(tabs)/reports.tsx`: the three centre texts get `maxWidth` from that
  function; the gaps (2, 9), the chip's padding (9, 3) and the two minimum font
  scales (0.6, 0.7) that were literals in the styles and props are named
  constants used by both the styles and the limits. `PIE_HOLE_INSET` is 20
  instead of 32. Nothing else on the screen changed.

**The hole inset (follow-up, decided by the orchestrator).** The first build
kept the inset at 32 (hole 104 wide, radius 52). There the chip's place allowed
only 68.5 on Android, so "▲ 125% vs Dec" and every Russian chip text ended in an
ellipsis at the 0.7 minimum scale, which does not meet the ticket. The
prototype's centre is wider: its dashed ring starts near radius 67 of the
pie's 84 (the 150-wide track with a 7 border, inset 9, carries 10-wide dashes),
so its centre is about 134 wide. The inset is now 20: the hole is 128 wide
(radius 64) and the coloured ring 20 thick instead of 32. The prototype's
centre is still 6 wider than the app's.

**How the row heights are known.** The limit depends on where each row sits,
which depends on the rows' heights, which come from the fonts' natural line
heights — and those differ by platform: RN's Android default keeps the font
padding (`includeFontPadding`), so Inter's line is 1.43em and Space Grotesk's
1.44em there, against 1.21em and 1.28em on iOS. The stack is about 90 tall on
Android and 78 on iOS, a difference worth about 12px of chip width. A fixed
limit safe for both platforms would have cost those 12px on iOS. So the screen
measures instead: three hidden single lines (one per text role, no width limit,
opacity 0, hidden from screen readers) report their laid-out height through
`onLayout`, and the limits are computed from those heights. The visible rows
themselves are deliberately not measured: their font scales down to the width
limit, so their height would feed the limit back into itself (limit → scale →
height → limit), which can settle in a two-frame oscillation once layouts round
to pixels. The hidden probes have no width limit, so their height is the natural
one and never changes. The centre rows are drawn only once the limits exist, so
no frame shows an overflowing chip; on first mount the centre appears a frame or
two after the pie.

**The numbers as built** (hole radius 64, inset 20; Android row heights
38 / 18 / 17 as the fonts lay out there, so the stack is 90 tall and the chip's
bottom edge is 45 from the centre; the phone's probes decide the real values):

| Row | Limit (Android / iOS) | Texts at that limit (Android) |
| --- | --- | --- |
| Figure | 109.7 / 111.1 | "1,234.56" full size; "12,345.67" 0.89 (23px); "123,456.78" 0.79 (21px); "12,345,678.90" 0.62; "123,456,789.00" needs 0.57 → truncated at the 0.6 floor |
| Caption | 124.2 / 125.5 | "Expenses" 56 and "Расходы" 53 wide: unaffected |
| Chip | 103.8 / 110.8 | "80% vs Nov", "▼ 9% vs Dec", "100% vs Dec" and "▲ 125% vs Dec" (103.5) full size; "▲ 1000% vs Dec" 0.94; Russian "80% против ноя" 0.96, "▲ 125% против дек." 0.78 (8.6px), "▲ 1000% против дек." 0.74 (8.1px) |

Text widths are the fonts' own advance widths (Inter 700 at 11px with tabular
digits 0.6465em, Space Grotesk 700 at 26px with tabular digits 0.62em, plus the
chip's 18 of padding), not a rendering.

**What the hole inset buys** (same function, Android heights, the three chip
texts that did not fit at 32):

| Hole inset | Chip limit | "80% vs Nov" | "▲ 125% vs Dec" | Russian "▲ 125% против дек." |
| --- | --- | --- | --- | --- |
| 32 (before the follow-up) | 68.5 | 0.82 | truncated | truncated |
| 28 | 81.6 | 0.98 | truncated | truncated |
| 24 | 93.1 | 1.00 | 0.90 | 0.70 (just) |
| **20 (as built)** | **103.8** | **1.00** | **1.00** | **0.78** |

**Decisions made without the user.**

- Measure the row heights with hidden probes rather than fixing them from the
  fonts' metrics: the Android and iOS line heights differ by ~12px of stack, and
  the probes follow the device (and a system font scale) without a per-platform
  constant.
- A text row's visible part is modelled as the bottom `fontSize` of its box
  (cap height plus descender: 0.99em for Space Grotesk's digits, 0.97em for
  Inter's caps and descenders), because the box above the glyphs is transparent
  and may overlap the ring invisibly; limiting the figure by its box top would
  cut its limit from 109.7 to 91.
- The chip is modelled as a pill (its `borderRadius: 9999` ends are
  semicircles); as a rectangle its limit would be 91 instead of 103.8.
  iOS draws continuous corners, which are a little fuller than circular arcs;
  the limit is exact on Android, and may be about a pixel generous on iOS.
- Rows that may shrink (`adjustsFontSizeToFit`) are placed at their natural
  height, which is the worst case for the top and bottom rows; the caption,
  which straddles the centre, also gets half the possible shrink of the rows on
  its other side added to its distance.
- The gap, padding and minimum-scale literals became named constants (same
  values) so the styles and the limits cannot drift apart.

**What jest cannot cover.** The real text widths (the tables above are font
advance widths; `adjustsFontSizeToFit`, truncation and the actual pixel widths
are native), the real line heights on the phone (the probes read them; the
tables assume 38 / 18 / 17 for Android), and the rendering: that the chip's ends
keep a visible gap to the slices in both themes, that the shrunken texts are
still legible, and that the centre's one-frame delay at mount is not noticed.

**Left open.**

- Totals of nine or more digits ("123,456,789.00") truncate in the figure at
  the 0.6 floor; eight digits ("12,345,678.90") still fit at 0.62.
- A system font scale makes every row taller and every text wider at once:
  from about 1.1 the longest Russian chip text ("▲ 125% против дек.") truncates
  again, from about 1.3 the three-digit English chip ("▲ 125% vs Dec") too, and
  beyond about 1.4 the stack is taller than the hole and the limits collapse
  towards zero. Capping the scale (`maxFontSizeMultiplier`) on the centre texts
  is an accessibility decision for the user.
- The prototype's centre is about 134 wide against the app's 128; matching it
  exactly would mean an inset of about 17.

**Phone check.**

1. Open Reports on a month whose previous month has spending, so the chip shows
   (December if November has data, or step back with the chevrons).
2. Check the chip's ends keep a gap to the coloured slices, and that no chip
   text ends in an ellipsis; switch the theme (light and dark) and the language
   (English and Russian) and check again. Expected on Android: English chips
   through "▲ 125% vs Dec" at full size; the longest Russian chip
   ("▲ 125% против дек.") at about 0.78 of its size (8.6px) — judge whether that
   is still legible.
3. Check the ring: 20 thick, with the total and "Expenses" / "Расходы" inside
   the hole. A five-digit total ("12,345.67") shrinks to 0.89 and a six-digit
   one to 0.79 of the size and stays complete; nine digits end in an ellipsis
   (open item).
4. Open the Reports tab cold: the centre appears right after the pie; confirm
   the short delay is not noticeable and no overflowing chip flashes.
5. With TalkBack on, focus the pie: it is announced as before (the hidden
   measuring lines are not read).
