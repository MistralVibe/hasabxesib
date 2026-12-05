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

**Status:** code complete (2026-12-05). Open items: on Android the chip texts
with a three-digit percentage ("▲ 125% vs Dec") and every Russian chip text are
wider than the hole at the chip's place even at the chip's minimum font scale, so
they end in an ellipsis (row 3, numbers and options below); a total of six or more
digits ("123,456.78") does the same in the figure; the phone check is deferred to
the user.

- [x] The comparison chip lies entirely inside the pie's hole: no part of it touches or covers a coloured slice, in dark and light theme. (By construction: the chip's width is the widest pill that fits in the hole at its place; phone check pending.)
- [x] The total figure and the caption above the chip stay inside the hole as well, for wide totals (for example "12,345.67") and long captions. ("12,345.67" fits at 0.65 of its size on Android; "123,456.78" is truncated, see below.)
- [ ] The chip stays on one line in the trend-chip text role and stays legible; the English and Russian texts fit (for example "80% vs Nov", "▲ 125% vs Dec" and their Russian forms). (One line and the role: yes. Fits: "80% vs Nov" yes; "▲ 125% vs Dec" and the Russian forms do not fit inside the hole at the current inset — numbers and options below.)
- [x] The limit comes from a pure, tested function in `src/domain/pie.ts` (for example the widest rectangle of a given height inside a circle, or the circle's width at a distance from its centre); the screen keeps only the pie's existing constants (size 168, hole inset 32). (`circleWidthAt` and `pieCenterRowWidths`; the screen derives the hole radius from the two constants and names the stack's existing gaps, padding and minimum scales instead of adding new geometry.)
- [x] The pie's size, its hole inset, its solid slices and the rest of the Reports screen are unchanged.
- [x] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`: tsc, eslint and jest passed, 21 suites / 206 tests; the Android export was not run — user decision, the user runs it); committed to main, never pushed.
- [ ] Checked on the phone in dark and light theme, in English and Russian, on a month whose comparison chip is shown. Deferred to the user's manual phone check.

## Outcome

**What was built.** The centre of the Reports pie (total, caption, comparison
chip) is now limited row by row to the widest shape that fits in the hole's
circle at the row's own place, instead of the hole's full diameter:

- `src/domain/pie.ts`: `circleWidthAt(radius, distance)` (the chord of a circle
  at a distance from its centre) and `pieCenterRowWidths(radius, rows)` — the
  rows of the centre stack, stacked with their gaps and centred in the hole; a
  text row is limited by the chord at the top of its glyphs, a chip by its
  rounded ends. Eleven tests cover both in `pie.test.ts`, among them a check that
  every row's visible shape lies within the circle at the width returned.
- `app/(tabs)/reports.tsx`: the three centre texts get `maxWidth` from that
  function; the gaps (2, 9), the chip's padding (9, 3) and the two minimum font
  scales (0.6, 0.7) that were literals in the styles and props are named
  constants used by both the styles and the limits. Nothing else on the screen
  changed.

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

**The numbers** (hole radius 52; Android row heights 38 / 18 / 17 as the fonts
lay out there, so the stack is 90 tall and the chip's bottom edge is 45 from
the centre; the phone's probes decide the real values):

| Row | Limit (Android / iOS) | Texts at that limit |
| --- | --- | --- |
| Figure | 80.4 / 82.2 | "999.99" 0.94; "1,234.56" 0.74 (19px); "12,345.67" 0.65 (17px); "123,456.78" needs 0.58 → truncated at the 0.6 floor; Russian "1 234 567,89" truncated |
| Caption | 99.2 / 100.9 | "Expenses" 56 and "Расходы" 53 wide: unaffected |
| Chip | 68.5 / 80.4 | "0% vs May" 0.88 (9.7px); "80% vs Nov" 0.82 (9.0px); "▼ 9% vs Dec" and "100% vs Dec" 0.77 (8.5px); "▲ 125% vs Dec" needs 0.66 → truncated at the 0.7 floor; Russian "80% против ноя" needs 0.64 → truncated; "▲ 125% против дек." needs 0.52 → truncated |

Text widths are the fonts' own advance widths (Inter 700 at 11px with tabular
digits 0.6465em, Space Grotesk 700 at 26px with tabular digits 0.62em, plus the
chip's 18 of padding), not a rendering.

**What it would take for the chip texts to fit** (same function, Android
heights, none of this is built — each is a design decision for the user):

| Change | Chip limit | "80% vs Nov" | "▲ 125% vs Dec" | Russian "▲ 125% против дек." |
| --- | --- | --- | --- | --- |
| As built (inset 32, gap 9) | 68.5 | 0.82 | truncated | truncated |
| No gap above the chip (9 → 0) | 79.5 | 0.96 | 0.77 | truncated |
| Hole inset 28 | 81.6 | 0.98 | 0.79 | truncated |
| Hole inset 24 | 93.1 | 1.00 | 0.90 | 0.70 (just) |
| Hole inset 20 | 103.8 | 1.00 | 1.00 | 0.78 |

A shorter Russian pattern (the dictionary's "против" is 6 letters) would fix the
Russian chip on its own; a minimum font scale below 0.7 would fit the English
three-digit texts at 7px and less, which is not legible.

**Decisions made without the user.**

- Measure the row heights with hidden probes rather than fixing them from the
  fonts' metrics: the Android and iOS line heights differ by ~12px of stack, and
  the probes follow the device (and a system font scale) without a per-platform
  constant.
- A text row's visible part is modelled as the bottom `fontSize` of its box
  (cap height plus descender: 0.99em for Space Grotesk's digits, 0.97em for
  Inter's caps and descenders), because the box above the glyphs is transparent
  and may overlap the ring invisibly; limiting the figure by its box top would
  have cut its limit from 80 to 52 and truncated "12,345.67".
- The chip is modelled as a pill (its `borderRadius: 9999` ends are
  semicircles); as a rectangle its limit would be 52 instead of 68.5. iOS draws
  continuous corners, which are a little fuller than circular arcs; the limit
  is exact on Android, and may be about a pixel generous on iOS.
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

- Row 3: the English three-digit and all Russian chip texts truncate on Android
  at the current inset; the table above lists what each option buys.
- Six-digit totals ("123,456.78") truncate in the figure.
- A system font scale above about 1.15 makes the stack taller than the hole;
  the limits then shrink towards zero and the centre texts collapse. Capping the
  scale (`maxFontSizeMultiplier`) on the centre texts is an accessibility
  decision for the user.

**Phone check.**

1. Open Reports on a month whose previous month has spending, so the chip shows
   (December if November has data, or step back with the chevrons).
2. Check the chip's ends keep a gap to the coloured slices; switch the theme
   (light and dark) and the language (English and Russian) and check again.
   Expected on Android: "80% vs Nov" shrinks to about 9px; "▲ 125% vs Dec" and
   every Russian chip end in an ellipsis — the open item above.
3. Check the total and "Expenses" / "Расходы" stay inside the hole. A month with
   a total of five digits ("12,345.67") shrinks but stays complete; six digits
   end in an ellipsis (open item).
4. Open the Reports tab cold: the centre appears right after the pie; confirm
   the short delay is not noticeable and no overflowing chip flashes.
5. With TalkBack on, focus the pie: it is announced as before (the hidden
   measuring lines are not read).
