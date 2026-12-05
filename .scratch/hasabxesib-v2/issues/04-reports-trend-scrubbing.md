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

**Status:** ready-for-agent

- [ ] Touching the plot and moving along it moves the marker from month to month and updates the chip; the marker snaps to months and never leaves the chart.
- [ ] The marker stays on the last month touched after the finger leaves; a tap elsewhere on the plot moves it.
- [ ] The guide line runs through the marker; there is exactly one marker on the chart, including before any touch (on the current month).
- [ ] The chip shows the short month name and the formatted amount in the title row, in both languages.
- [ ] A horizontal drag on the chart does not scroll the page; the page still scrolls from a vertical drag.
- [ ] The chart's screen-reader label includes the selected month and amount.
- [ ] The nearest-point function is pure and tested; `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): scrub slowly and quickly in both themes and languages; the chip's text fits; the marker is not clipped at the first and last month; the page does not jump while scrubbing.

## Outcome

_(filled in by the implementer)_
