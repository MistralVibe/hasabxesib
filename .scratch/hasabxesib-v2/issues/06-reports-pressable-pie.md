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

**Status:** code complete (2026-12-05). Open items: the phone pass (steps
below), for the user; the wave's full checks run by the orchestrator on the
combined tree.

- [x] The pie is 224 wide with a 26-thick ring; the total, caption and chip fit inside the hole in both themes and languages, as before. (`PIE_SIZE` 224 and `PIE_HOLE_INSET` 26 — the hole is 172 wide, a third more than the old 128, and the centre rows keep `pieCenterRowWidths` on the same roles, so every limit grew; theme and language fit check on the phone pending.)
- [x] With more than five categories, the pie has an "Other" slice for the rest and its slices add up to the month; with five or fewer there is none. (`pieSlices(rows, 5, theme.colors.textSecondary)` in `src/domain/pie.ts`, tested: five biggest by amount plus one slice whose amount and share are the sums of the rest, `PIE_OTHER_KEY`, no slice at five or fewer.)
- [x] Tapping a slice selects it: it pulls out by 8 and the others fade to 45 percent; tapping it again, the card's empty area or changing the month clears the selection. (`pieSliceAt` resolves the tap; the picked arcs translate `pieDirection(middle) * 8` and the rest draw at `PIE_FADED_OPACITY`; the screen's `selectedSlice` clears on the picked slice, the hole, a `Pressable` around the pie card's content, and `changeMonth`. Fade and pull-out check on the phone pending.)
- [x] While a slice is selected the hole shows its amount and its share of the month; the comparison chip is hidden; everything returns when the selection clears. (The hole's `centerLabel` becomes `formatAmount(amount)` and `centerCaption` becomes `reports.ofTotal`; `centerChip` is `null` while picked; the base disc and the chip return with the total.)
- [x] The name pill appears next to the selected slice with the colour dot, stays inside the card at every angle and for long names (including Russian), and may overlap the faded pie. (`piePillPlacement`, tested over every 10° with a 190-wide pill and over the top/bottom clamps: the pill's near edge sits the gap beyond the ring as drawn, and a box that would leave the container is pushed back inside it. Long-name and Russian check on the phone pending.)
- [x] Tapping a row of the top-categories list selects its slice and the selected category's row is highlighted; tapping the row again clears the selection. (Rows are `Pressable` buttons with `accessibilityState={{ selected }}` toggling the same `selectedSlice`; the picked row wears its category's tint at 13% with the `theme.radii.md` radius, inset by a margin that is always applied so nothing moves.)
- [x] The slice under a tap and the pill's position come from pure, tested functions. (`pieSliceAt` and `piePillPlacement` in `src/domain/pie.ts`, with `pieDirection`, `pieContainerHeight`, `pieSliceRanges` and `pieSlices`; 25 new tests written first.)
- [x] The pie's screen-reader label names the category, amount and share while a slice is selected. (`reports.a11ySlice` with the picked name — `reports.other` for the "Other" slice — `money()` of its amount and its rounded share; the old `reports.a11yByCategory` summary otherwise.)
- [x] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed. (Results below.)
- [ ] Phone pass (listed in the Outcome for the user): tap slices at every position around the pie in both themes and languages, with a long Russian name; the pill stays inside the card; the amount fits; the list highlight; an "Other" slice on a month with many categories; changing the month clears the selection.

## Outcome

**What was built.** The Reports pie is a third larger — 224 wide, a 26-thick
ring, a 172-point hole — and it answers a press. The geometry and the data
shaping live in `src/domain/pie.ts`:

- `pieSlices(rows, maxCategories, otherColor)` — the month's slices as the pie
  draws them: the biggest categories, plus one "Other" slice in the neutral
  colour handed in for the sum of the rest when more than that many spent, so
  the slices add up to the month. It sorts by amount first, so the pie shows
  the biggest even if the rows arrive in another order; a month with five or
  fewer comes back unchanged.
- `pieSliceRanges(slices)` — each slice's exact angular range (shares
  normalised over the slices received, the last absorbing the remainder).
  `pieArcs` now builds on it, so the arcs and the ranges can never disagree,
  and every arc carries the `sliceKey` it paints (its React key stays its own).
  That is the way a tap comes back as a slice.
- `pieSliceAt(point, { size, holeInset, arcs, exploded })` — the slice under a
  tap by geometry: the distance from the centre says whether the tap is on the
  ring (the hole and past the ring answer nothing) and the angle says which
  arc, each slice tested in the frame it is drawn in, so the pulled-out slice
  answers where it is now rather than where it came from.
- `pieDirection(angle)`, `pieContainerHeight(size, pillHeight, margin)` and
  `piePillPlacement({ angle, size, explode, gap, pill, container })` — the unit
  direction of an angle (0° up, clockwise, y down), the pie's container (the
  pie plus the pill's height and 12 above and below it) and the pill's box: its
  centre in the direction of the slice's middle angle with its near edge the
  gap beyond the ring as drawn, then pushed back inside the container at any
  edge it would leave. The reach is the rectangle's own reach along that ray,
  so an oblique pill clears the ring too.

On the screen, `SpendingPie` takes `selectedKey`, `selectedName` and `onSelect`.
A tap is resolved through `pieSliceAt`, and the same vector —
`pieDirection(middle) * 8` — both translates the picked slice's arcs and is
handed back to `pieSliceAt` as the exploded offset, so the hit test and the
drawing cannot drift apart. The base disc that backs the seams leaves while a
slice is picked (at 45% it would tint every faded slice with the first colour)
and returns with the total. The hole reads the picked slice's amount in the
figure role with `reports.ofTotal` as its caption, and the comparison chip is
not drawn then. The name pill is measured on its first frame and placed by
`piePillPlacement`; it is drawn after the pie, so it lies above it: surface
colour, a 1px border in the slice's colour, an 8px dot and the name in the
label role, one line, `maxWidth` the pie's width.

The screen keeps `selectedSlice` — a category id, or the "Other" key — clears
it in `changeMonth` (both month buttons) and from a `Pressable` around the pie
card's content that sits under the pie's own, and gives it to the
top-categories list, whose rows became buttons with
`accessibilityState={{ selected }}` that pick their slice and wear their
category's tint while it is out. Tapping a row again clears. The pie's spoken
label is `reports.a11ySlice` with the picked name, amount and share, or the old
summary; `reports.other` names the "Other" slice in the pill and in its label.
No dictionary was edited; `reports.other`, `reports.a11ySlice` and
`reports.ofTotal` were already there.

**Files changed.**
- `src/domain/pie.ts` — the slices, ranges, tap, direction, container and pill
  geometry; the module's docblock now covers both.
- `src/domain/__tests__/pie.test.ts` — 25 new tests, written first (red, then
  green); the file's 17 existing tests are untouched and still pass.
- `app/(tabs)/reports.tsx` — the constants, `SpendingPie`, the pie card, the
  top-categories rows, the selection state and the a11y label.

**Decisions made without the user.**
1. **The container is the pie's own 224 square, taller by 40 above and below.**
   The ticket fixes the reserve at "the pill's height plus 12 above and below";
   the pill lays out 26–28 tall, so the reserve is 38–40. The container is the
   pie's own box rather than the card's content width, so the pure placement
   needs no measurement of the card; a pill that would leave is pushed back and
   overlaps the faded pie, as the ticket allows.
2. **The air between the ring and the pill is 4.** The ticket fixes the
   container's margin at 12 but not this gap; 12 = the pull-out (8) + 4, so at
   a gap of 4 a pill pointing at 12 o'clock sits exactly on the container's top
   edge instead of being clamped, and it still clears the ring at 12 and 6
   o'clock.
3. **The container reserves the taller pill (28, Android's font padding), not
   the measured one.** Reserving the measured height would change the card's
   height the moment a selection appears; reserving 28 leaves iOS's 26-tall
   pill 2 points of air and lands Android's flush. The placement itself uses
   the measured box, so a pill that lays out taller is still clamped inside.
4. **The pill is measured on its first frame:** it is drawn invisible at the
   container's corner for one layout pass and placed after. The layout guard
   compares width and height only, so moving the pill never re-measures it and
   there is no layout loop.
5. **The pill's near edge, not its centre, sits the gap beyond the ring.** The
   ticket says the centre is "just beyond the ring"; anchoring the near edge
   there is what keeps the ring unbroken at every angle, and the centre then
   lies half the pill's reach further out.
6. **The top-categories list keeps its five rows.** The ticket says the list
   "still shows every category" and also that it is "unchanged" and that
   nothing else on the screen changes; the list is a top-five list today, and
   widening it would change what the screen draws. Its rows are categories, so
   a category folded into "Other" has no row. This is the one sentence I read
   against its literal words — it is a one-line change (`byCategory.slice(0, 5)`
   → `byCategory`) if the user wants the longer list.
7. **The picked row is tinted with its category's colour at 13%**
   (`${color}22`, the transaction form's chip tint) with the 14-point radius,
   inside 10 points of inset margin that is always applied, so nothing moves
   when the highlight appears or goes.
8. **The pie's box keeps `overflow: 'visible'`** (the default, made explicit):
   the pulled-out slice is drawn 8 points past the pie's square and must not be
   cut at its edge on Android.
9. **A tap in the hole clears the selection.** It resolves to no slice, which
   is the pie's own "empty area"; doing nothing there would leave only the
   rim as a way out of a selection.
10. **The base disc and the dark theme's pie shadow leave while a slice is
    picked.** The disc exists to close the seams at full opacity; under 45%
    slices its colour would tint them all, and moving it is the only way to
    keep the pull-out's gap clean. The cost is that the picked slice pulls out
    without the pie's soft shadow — if it reads bare, the shadow can move to a
    disc that is always drawn.

**Left open.**
- The phone pass below and the Android export (`CI=1 npx expo export
  --platform android`) — both for the user. No expo command was run here.
- `piePillPlacement` places the pill by its measured box; a name wide enough to
  reach the pie's `maxWidth` ellipsizes inside the pill instead of leaving the
  container. Worth a look with the longest Russian name.
- The list-versus-pie question in decision 6.

**Commit.** The three files above and this ticket's Outcome are committed on
`main` with `SKIP_PRECOMMIT=1` and never pushed; the hash is in `git log`
under `06: Reports: a pie that answers a press`.

**Checks run** (this ticket's files only, 2026-12-05).
- `npx tsc --noEmit` — clean.
- `npx eslint "app/(tabs)/reports.tsx" src/domain/pie.ts
  src/domain/__tests__/pie.test.ts` — clean.
- `npx jest src/domain/__tests__/pie.test.ts` — 42 passed (25 new, 17 old).
- Also run, whole suite: `npx jest` — before this ticket's commit, 25 suites
  and 311 tests passed, including `architecture.test.ts` (reports.tsx adds no
  literal radius equal to a token — the new ones come from `theme.radii` — and
  no font family literal) and `i18n.smoke.test.ts` (no dictionary edited).
- Re-run a few minutes after the commit, the whole suite shows 26 suites passed
  and one *failed to load*: `app/__tests__/splash.test.ts` (314 individual
  tests passed, none failed). That is another subagent's new, in-flight file
  for tickets 08/09 — a file this ticket does not own, mid-write in the same
  tree — and is not caused by anything in this ticket's files. `npx tsc
  --noEmit` and `npx eslint .` were clean over the whole tree at that moment.
- The tree carried other subagents' work in progress throughout (`categories.tsx`,
  `settings.tsx`, the icon assets and tools, then `_layout.tsx`, `app.json` and
  the dictionaries); none of it was touched or staged, and this ticket's commit
  holds its four files and nothing else.

**Phone check (dark and light theme, English and Russian).**
1. Tap each slice in turn — top, right, bottom, left and the narrow ones: the
   slice pulls out by 8, the rest fade, the hole shows that category's amount
   and its share, the comparison chip goes, and the pill sits beside the slice
   with a dot in its colour.
2. Tap the same slice again, then the card's empty area beside the pie, then
   the hole: the selection clears each time, and the total, "Expenses" and the
   chip come back.
3. Tap a row of the top-categories list: its row is tinted, its slice is out
   and the pill names it. Tap it again: cleared. Tap another row: it moves.
4. Walk the month card back and forward: the selection clears and the pie comes
   back whole each time.
5. On a month with six or more categories spending, the pie has a grey "Other"
   slice that closes it; the pie's slices now add up to the month. Tap it: the
   pill says "Other" ("Другое"), the hole shows the summed amount and the
   combined share, and the list has no "Other" row.
6. In Russian, rename a category to something long ("Коммунальные услуги и
   интернет") and select its slice at the top, the right, the bottom and the
   left: the pill stays inside the card on one line, and the amount still fits
   (it shrinks a little).
7. At 3 and 9 o'clock (especially on Android) the pulled-out slice is not cut
   off at the pie's edge.
8. With TalkBack / VoiceOver on: the pie reads as one element, and while a
   slice is picked the label names the category, its amount and its share; the
   list rows are buttons announcing their category, amount, percent and
   whether they are selected.
