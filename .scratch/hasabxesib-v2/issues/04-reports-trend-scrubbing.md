# 04: Reports: the spending trend is scrubbed by a finger

**What to build:** The "Spending trend" chart answers a finger. While the user
touches the chart and moves along it, the chart shows the month and the amount
for the point nearest to the finger. The marker stays on the last month touched
when the finger leaves. The month and the amount are shown in the card's title
row, in the small chip that today shows the last month's name.

The behaviour, decided with the user:

- **Selected month.** The chart has a selected month: the current (last) month
  until the user touches the chart. A touch that starts on the plot, or moves
  on it, selects the month whose point is nearest to the finger's horizontal
  position; the selection snaps to months, never between two. A touch that
  ends leaves the selection as it is. A tap elsewhere on the plot moves the
  selection to that month. The chart shows the twelve months ending at the
  current month (ticket 02).
- **Drawing.** A marker sits on the line at the selected month (a filled dot
  with a ring in the surface colour), and a thin vertical guide line in the
  axis colour runs through it from the top of the plot to the baseline. The
  single end marker the chart draws today is replaced by this marker, so the
  chart always has exactly one marker.
- **Readout.** The chip in the card's title row, right of the title, shows the
  selected month's short name, a middle dot and the formatted amount (for
  example "Nov · 1,234.56"), in the trend-chip text role with tabular figures.
  The amount is formatted with the same formatter the chart's axis uses.
- **Screen readers.** The chart's summary label keeps describing the whole
  chart and appends the selected month and its amount
  (`reports.a11yTrendSelected`). The chip is a text the screen reader reads.
- **Touch and scrolling.** The chart is inside the screen's vertical scroll
  view. A horizontal movement on the chart moves the marker and must not
  scroll the page; a vertical movement that starts elsewhere scrolls the page
  as before. Use the view's touch events (the app uses no gesture library); do
  not add a dependency.
- **Pure geometry, tested.** The index of the point nearest to a horizontal
  position (clamped to the first and the last month) is a pure function with
  tests, next to the existing trend-chart geometry.

Strings: only `reports.a11yTrendSelected` from ticket 00 is needed; do not edit
the dictionaries. The Reports screen file is yours alone in this wave.

**Blocked by:** 02 (the same screen file, and the chart's new window).

**Status:** code complete (2026-12-05). Open items: the phone pass (steps
below), for the user; the wave's full checks run by the orchestrator on the
combined tree.

- [x] Touching the plot and moving along it moves the marker from month to month and updates the chip; the marker snaps to months and never leaves the chart. (The plot is a transparent responder view over the drawn line only: `onResponderGrant`/`onResponderMove` map `locationX` through the new tested `trendNearestIndex`, which snaps to the nearest month and clamps onto the first and the last. The chip reads the same `trend[selectedIndex]` the marker is drawn from.)
- [x] The marker stays on the last month touched after the finger leaves; a tap elsewhere on the plot moves it. (The selection is the screen's state, so a release changes nothing; a grant selects the month under the finger.)
- [x] The guide line runs through the marker; there is exactly one marker on the chart, including before any touch (on the current month). (The old end marker and its glow are now drawn at the selected month, which starts as the window's last — the current one — and a 1px `theme.colors.border` guide runs from the top gridline to the baseline. Theme check on the phone pending.)
- [x] The chip shows the short month name and the formatted amount in the title row, in both languages. (`shortMonth` + the axis formatter, `"Nov · 1,234.56"`, in `theme.type.body.trendChip` with tabular figures, right of the title in a new `trendHeader` row. Russian fits check on the phone pending.)
- [x] A horizontal drag on the chart does not scroll the page; the page still scrolls from a vertical drag. (The plot claims the responder on touch down and the screen sets `scrollEnabled={!scrubbing}` for the gesture, so the page cannot start scrolling under the finger; a drag that starts anywhere else uses the normal scroll view. Phone check pending.)
- [x] The chart's screen-reader label includes the selected month and amount. (`reports.a11yTrend` kept, then `reports.a11yTrendSelected` appended with the long month name and `money()` of the selected month's spending.)
- [x] The nearest-point function is pure and tested; `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed. (`trendNearestIndex` in `src/domain/trendChart.ts`, 6 tests written first; results below.)
- [ ] Phone pass (listed in the Outcome for the user): scrub slowly and quickly in both themes and languages; the chip's text fits; the marker is not clipped at the first and last month; the page does not jump while scrubbing.

## Outcome

**What was built.** The spending trend answers a finger. A touch that lands on
the plot — or moves along it — selects the month whose point is nearest to the
finger, snapping to months and clamped onto the first and the last; the marker
sits on that month's point and stays there when the finger leaves, until
another touch moves it. The marker is the dot the chart already drew (a 9px
accent dot in a 2px surface ring) with the prototype's stepped glow, now drawn
at the selected month instead of only at the end, plus a new 1px vertical guide
line in the axis colour from the top gridline to the baseline. Before any touch
the selection is the window's last month — the current one — so the chart has
exactly one marker at all times.

The chip that used to sit over the chart's top-right corner now lives in the
card's title row, right of the title, and shows the selected month's short name,
a middle dot and its amount in the axis formatter (`"Nov · 1,234.56"`), in the
trend-chip role with tabular figures. It follows the marker, not the month card
above the screen. The chart's spoken summary still describes the whole window
and appends the selected month and its amount (`reports.a11yTrendSelected`).

**Files changed.**
- `src/domain/trendChart.ts`: the new pure `trendNearestIndex(x, plotWidth,
  count)` — the month nearest to a horizontal position in the plot's own
  coordinates, clamped to the first and the last, `-1` when there is no month
  to select and the first month before the plot has been measured.
- `src/domain/__tests__/trendChart.test.ts`: 6 tests for it, written first
  (red), then the function (green); the file's existing 15 tests still pass.
- `app/(tabs)/reports.tsx`: `TrendChart` takes `selectedIndex`, `onSelect`,
  `onScrubStart` and `onScrubEnd`; the marker and glow moved from the end point
  to the selected point; the guide line; the transparent responder layer over
  the plot; the title row with the chip; the screen's selection state, the chip
  text, the appended a11y sentence and `scrollEnabled={!scrubbing}` on the
  page's scroll view.

**Decisions made without the user.**
1. **The page's scroll is paused while a finger is on the plot.** The plot
   claims the touch on contact (`onStartShouldSetResponder`, refusing a
   termination request) and the screen sets `scrollEnabled` false for the
   gesture: the position is already known when the finger lands, so a scrub
   never drags the page, and a drag that starts anywhere else scrolls exactly
   as before. The cost is that a vertical drag that *starts on the plot* scrubs
   instead of scrolling, which is what "a vertical movement that starts
   elsewhere scrolls the page" allows; the finger only has to leave the chart to
   scroll again.
2. **The glow follows the marker.** The ticket replaces "the single end marker"
   with the selected one; the prototype's translucent halo is part of the
   marker's look, so it moved with the dot rather than staying behind at the last
   month. It is 5–7% accent discs, not a second marker.
3. **The chip is one text run.** The old chip put the figure in
   `theme.type.body.trendChipValue` (800) and the month in `trendChip` (700);
   the ticket asks for "the trend-chip text role", so both now use `trendChip`
   with tabular figures. `trendChipValue` is therefore unused in `tokens.ts` —
   left in place, that file is not this ticket's. The amount is the axis
   formatter (no currency sign), as the ticket says; the spoken sentence keeps
   `money()` like the rest of the summary.
4. **The chip shows the trend's month, not the month card's.** Before, it read
   the selector's month and spending; the ticket makes it the readout of the
   marker, so it now moves with the finger even when the month card sits in the
   past. The month card still drives the pie, both lists, the comparison chip
   and the cashflow strip.
5. **The marker's month is spoken with its long name** (`"November"`), matching
   the bar chart's announced months, and the two sentences are joined with
   ". ". The selected month of a one-month chart is that month wherever the
   finger is, and a broken `locationX` reads as the first month instead of
   `NaN`.
6. **The touch layer covers the plot's column only** (from the plot's left edge
   to the last point, the chart's full height), so a tap on the axis labels or
   the card's padding changes nothing and still scrolls the page.

**Left open.**
- The phone pass below and the Android export (`CI=1 npx expo export
  --platform android`) — both for the user.
- At the first month the marker's dot overlaps the last few points of the axis
  label column (the plot starts 36 from the card's left edge and the dot is 13
  wide); it is not clipped, but if it looks crowded the fix is a left inset for
  the first point, which would change `trendPoints` and touch ticket 02's
  geometry.
- While scrubbing, only a month change re-renders the screen (React bails out
  on the same index), so a drag costs at most one render per month crossed. If
  a low-end Android still stutters, the next step is to memoise the cards below
  the trend card, which re-render with the screen today.

**Commit.** The code above and this ticket's Outcome are on main in `ccb2f9b`,
another subagent's commit: it ran while this ticket's paths were staged in the
shared index and carried them in with its planning files. Nothing was reverted
or amended — that commit is not this ticket's to rewrite — so the work sits
under a message that does not name this ticket. This note's commit (`04: …`) is
the ticket's own entry in the log; it changes nothing but this file.

**Checks run** (this ticket's files only, 2026-12-05).
- `npx tsc --noEmit` — clean.
- `npx eslint "app/(tabs)/reports.tsx" src/domain/trendChart.ts
  src/domain/__tests__/trendChart.test.ts` — clean.
- `npx jest src/domain/__tests__/trendChart.test.ts` — 21 passed (the 6 new
  ones and the file's existing 15).
- Also run, whole suite: `npx jest` — 24 suites, 271 tests passed, including
  `architecture.test.ts` (reports.tsx adds no radius literal — the count stays
  12 — and no font family literal) and `i18n.smoke.test.ts` (no dictionary
  edited).
- No dependency changed; no `expo` command run; nothing pushed. The other
  subagent's files in this tree were not touched, and the suite was green with
  its work in progress at the time of writing.

**Phone check (dark and light theme, English and Russian).**
1. Open Reports: the trend card's title row shows the chip with the current
   month and its amount, and the chart's marker (dot + guide line) sits on the
   last month, not on an earlier one.
2. Drag slowly along the line from the first month to the last: the marker
   follows month by month, snapping, and the chip's month and amount change with
   it. Speed up and shake the finger up and down a little while dragging: the
   marker keeps to the nearest month and the page does not move.
3. Lift the finger: the marker and the chip stay on the last month touched.
   Tap the middle of the plot: the marker jumps to the month under the finger.
   Tap the far left and the far right of the plot: the marker reaches the first
   and the last month without leaving the chart, and the dot is not clipped.
4. Drag vertically outside the chart: the page scrolls as before. Drag
   horizontally on the chart: the page does not scroll, and it scrolls again
   after the finger lifts.
5. The chip: read it in Russian (`"дек. · 1 234,56"`) with a large system font —
   the text fits on one line and the title does not wrap oddly. Check that the
   pill does not overflow the card.
6. Select a past month with the month card: the pie and the lists follow the
   card while the chart's chip and marker keep the reader of the trend; moving
   the marker leaves the pie alone.
7. With TalkBack / VoiceOver on: the chart still reads as one element, saying
   the window's lowest and highest and then "Selected month: November,
   $1,234.56"; after scrubbing, the sentence names the new month.
