# 06: Reports: a pie that answers a press

**What to build:** The "Spending by category" pie grows from 168 to 224 wide
and answers a tap. Tapping a slice selects it until the user taps it again,
taps the card's empty area or changes the month. The selected slice pulls out
of the pie while the other slices fade. The category's amount and its share of
the month's spending appear inside the pie, and its name appears outside the
pie next to the slice in a small pill. The same category's row in the
top-categories list under the pie is highlighted at the same time, and tapping
a row selects its slice. When more than five categories have spending, the pie
adds an "Other" slice for everything beyond the five biggest, so the pie adds
up to the month.

The behaviour, decided with the user:

- **Size.** The pie is 224 wide. The hole is inset 26 from the pie's edge, so
  the ring is 26 thick and the hole 172 wide. The centre rows keep the width
  limits computed from the hole's circle and the measured text heights (the
  existing mechanism); nothing in it is removed.
- **"Other" slice.** When the month has more than five categories with
  spending, the slices are the five biggest plus one slice for the sum of all
  the others, in a neutral colour of the theme (the secondary text colour of
  the current theme), with the label `reports.other`. With five or fewer
  categories the pie has no "Other" slice. The top-categories list under the
  pie still shows every category; it has no "Other" row.
- **Selection.** A tap on the pie is resolved to a slice by geometry: a pure,
  tested function takes the tap's position relative to the pie's box, the
  pie's size and hole inset, the drawn arcs and the exploded offset, and
  returns the slice's key, or nothing when the tap is in the hole or outside
  the ring. Tapping a slice selects it; tapping the selected slice again, the
  card's empty area (not a row of the list), or changing the month clears the
  selection. Tapping a row of the top-categories list selects that category's
  slice; tapping it again clears the selection.
- **Drawing.** The selected slice's arcs are translated 8 points outward along
  the middle of the slice's angle (the middle of the angle range its arcs
  cover); every other slice is drawn at 45 percent opacity. The hole then
  shows the category's amount in the total's text role and, as the caption,
  its share of the month's spending in the existing "percent of total"
  wording (`reports.ofTotal`); the comparison chip is not shown while a slice
  is selected. When the selection clears, the total, the caption and the chip
  return. For the "Other" slice the amount is the sum and the share is the
  combined share.
- **The name pill.** The category's name is drawn outside the pie in a pill:
  the surface colour, a 1px border in the category's colour (for "Other", the
  neutral colour), the category's colour as a small dot and the name in the
  label text role, one line. The pill's centre is placed in the direction of
  the slice's middle angle, just beyond the ring (beyond the exploded offset
  too), and is then kept inside the pie's container box: a pill that would
  leave the box at the left, right, top or bottom is moved back in, so it may
  overlap the faded part of the pie. The pie's container is taller than the
  pie by the pill's height plus 12 above and below. The pill's position comes
  from a pure, tested function. For the "Other" slice the pill says "Other".
- **Screen readers.** The list rows are the accessible way to select a slice:
  they become buttons with a selected state. The pie's own label, while a
  slice is selected, is `reports.a11ySlice` with the category's name, the
  amount and the share; otherwise it is the existing summary.
- **Nothing else changes** on the screen: the month card, the lists and the
  charts are as they are.

Strings: `reports.other` and `reports.a11ySlice` from ticket 00 exist; do not
edit the dictionaries. The Reports screen file is yours alone in this wave.

**Blocked by:** 04 (the same screen file).

**Status:** ready-for-agent

- [ ] The pie is 224 wide with a 26-thick ring; the total, caption and chip fit inside the hole in both themes and languages, as before.
- [ ] With more than five categories, the pie has an "Other" slice for the rest and its slices add up to the month; with five or fewer there is none.
- [ ] Tapping a slice selects it: it pulls out by 8 and the others fade to 45 percent; tapping it again, the card's empty area or changing the month clears the selection.
- [ ] While a slice is selected the hole shows its amount and its share of the month; the comparison chip is hidden; everything returns when the selection clears.
- [ ] The name pill appears next to the selected slice with the colour dot, stays inside the card at every angle and for long names (including Russian), and may overlap the faded pie.
- [ ] Tapping a row of the top-categories list selects its slice and the selected category's row is highlighted; tapping the row again clears the selection.
- [ ] The slice under a tap and the pill's position come from pure, tested functions.
- [ ] The pie's screen-reader label names the category, amount and share while a slice is selected.
- [ ] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): tap slices at every position around the pie in both themes and languages, with a long Russian name; the pill stays inside the card; the amount fits; the list highlight; an "Other" slice on a month with many categories; changing the month clears the selection.

## Outcome

_(filled in by the implementer)_
