# 02: Reports: the charts end at the current month; income vs expenses scrolls and answers a tap

**What to build:** On Reports, the two charts ("Income vs expenses" and
"Spending trend") always show the twelve months ending at the current calendar
month, whatever month the selector above them has picked; the selector keeps
driving the pie, the top-categories list, the biggest-transactions list and the
comparison chip. "Income vs expenses" becomes a chart of wide bars: four months
are visible at a time (eight bars), the chart opens with the current month at
its right edge, and the user scrolls it sideways into the past over the twelve
months. Tapping a bar shows its value on top of the bar. The current month is
drawn as unfinished.

The behaviour, decided with the user:

- **Window.** Both charts use the current calendar month as their end month.
  The card's caption "Last 12 months" and the chart height stay as they are.
  Nothing else on the screen moves: the month card, the pie, the lists and the
  trend chart's drawing are unchanged by this ticket (the trend's scrubbing is
  ticket 04).
- **Layout of the bar chart.** The plot area is a horizontal scroll view over
  twelve month cells; four cells fill the plot's width, so a cell is a quarter
  of it. Each cell holds an income bar and an expenses bar side by side
  (income on the left, as today), with the month's short name under the cell.
  The gridlines and their value labels (the maximum and half of it) stay fixed
  on the left while the cells scroll. The chart opens scrolled to its end, so
  the current month is at the right edge; it does not animate on opening.
- **Current month.** Its two bars use the chart's lighter shades (the soft
  colours the chart already receives) and its month label is emphasised (the
  text colour instead of the secondary one). Every other month is drawn as
  today.
- **Tapping a bar.** The whole cell column of a bar, from the baseline to the
  top of the plot, answers a tap (so a month with nothing in it answers too).
  A tap selects that bar and its value is drawn on top of the bar, in the
  chart-label text role with tabular figures; it never goes above the plot's
  top. A tap on another bar moves the value; a tap on the same bar again, or on
  the plot's background, clears it. A zero value is shown as "0" at the
  baseline. The formatted value is the one the chart's axis uses.
- **Screen readers.** Each bar is a button whose label is the month, the series
  (income or expenses) and the value (`reports.a11yBar` with `common.income` or
  `reports.expenseLabel` as the series), with a selected state.
- **Pure geometry, tested.** The cells' width and position, the initial scroll
  offset (the content's width minus the plot's width, never below zero) and
  the value label's vertical position (above the bar, never above the plot)
  live in a new pure domain module with tests, in the style of the trend-chart
  geometry tests. The screen measures the plot's width and passes it in.

Strings: only `reports.a11yBar` from ticket 00 is needed; do not edit the
dictionaries. The Reports screen file is yours alone in this wave.

**Blocked by:** 00 (its strings).

**Status:** ready-for-agent

- [ ] With an earlier month selected, both charts still end at the current month; the pie, the two lists and the comparison chip follow the selector.
- [ ] Four months fill the plot's width; the chart opens with the current month at the right edge and scrolls sideways over twelve months; the gridline values stay fixed while it scrolls.
- [ ] The current month's bars are lighter and its label emphasised, in both themes.
- [ ] Tapping a bar shows its value on top of it; another bar moves it; the same bar or the background clears it; a zero shows "0"; the value never leaves the plot.
- [ ] Each bar is an accessible button with the month, series and value, and a selected state.
- [ ] The cell geometry, the initial offset and the label position come from a pure tested module.
- [ ] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): scroll the chart in both directions; tap bars in both themes; the current month's look; the Russian labels; a horizontal drag on the chart does not scroll the page and a vertical drag elsewhere does.

## Outcome

_(filled in by the implementer)_
