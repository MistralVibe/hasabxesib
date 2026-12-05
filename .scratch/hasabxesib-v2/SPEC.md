# HasabXesib v2 — spec

Status: agreed with the user on 2026-12-05. The grill put sixteen decisions to
the user and every one was answered "yes"; the app icon's look waits for a
prototype the user will pick from. v2 is built on the v1 code in this same
repository; `app.json`'s version becomes 2.0.0 when v2 ships. The source notes
are in `IDEAS.md` next to this file; the tickets are in `issues/`.

## Problem statement

The user uses HasabXesib daily and has five things it does not let them do:

1. They cannot manage categories. The app ships fifteen of them, and the data
   layer supports custom ones, but no screen lets them add, rename, recolour or
   delete any category.
2. On Reports, picking an earlier month also rewinds both charts to end at that
   month, so the latest months disappear. The income-vs-expenses chart squeezes
   twelve months into the width of the screen, so its bars are thin and their
   values can only be guessed from the gridlines. The spending trend shows no
   value except at its last point.
3. They cannot start a new period with clean transactions without removing the
   app, and they want a safety copy on the device before anything is removed.
4. The spending-by-category pie is small, cannot be pressed, and drops every
   category beyond the five biggest.
5. The app has no icon of its own: it still carries the template's.

## Solution

- **Categories** get their own screen under Settings, where every category,
  predefined or custom, can be added, renamed, recoloured, given another icon
  and deleted. Deleting a category that is used moves its transactions and
  recurring rules to a category of the same type that the user chooses.
- **Reports**: the two charts always end at the current month; the month
  selector keeps driving the pie and the lists. "Income vs expenses" shows four
  months at a time, opens at the newest, scrolls sideways over twelve months,
  and shows a bar's value when the bar is tapped. "Spending trend" is
  scrubbed: a finger on the chart moves a marker from month to month and the
  title row shows the month and amount under it.
- **Remove all transactions** in Settings saves a backup in the app's own
  documents first, then removes every transaction and transfer. Settings can
  restore that backup and share a copy of it.
- **The pie** grows by a third, answers a tap by pulling the slice out and
  fading the others, shows the category's name next to the slice and its amount
  and share inside, adds an "Other" slice for everything beyond the five
  biggest, and highlights the matching row of the list under it.
- **The app icon** is drawn for the app (the look is the user's pick from the
  prototype), and the same mark goes on the splash screen and the About card.

## User stories

### Categories

1. As a user, I want to open a Categories screen from Settings, so that I can
   manage categories in one place.
2. As a user, I want the categories grouped into Expenses and Income, so that I
   find the one I mean.
3. As a user, I want to add a category with a name, a type, an icon and a
   colour, so that my own kinds of spending appear in the transaction form.
4. As a user, I want to pick the icon from a set and the colour from a palette,
   so that I do not have to find or type them.
5. As a user, I want to rename any category, including a predefined one, so
   that it says what I call it.
6. As a Russian-speaking user, I want a renamed category to show the name that
   was typed in every language, so that it never changes meaning.
7. As a user, I want to change a category's icon and colour without losing its
   translated name, so that I can restyle it.
8. As a user, I want the type fixed once a category exists, so that my old
   transactions never end up under the wrong type.
9. As a user, I want to delete a category nothing uses after one confirmation,
   so that I can remove clutter.
10. As a user, I want to be told, before I confirm, that the budget of the
    category I delete is deleted with it.
11. As a user, I want the transactions and recurring rules of a category I
    delete to move to another category of the same type that I choose, so that
    I lose no history.
12. As a user, I want the app to refuse to delete the last category of a type,
    so that every transaction can always be classified.
13. As a user, I want transactions moved to a category that has a budget to
    count against that budget, so that the budget tells the truth.
14. As a user, I want a renamed or recoloured category's history to stay in
    Reports, because it is the same category.
15. As a screen-reader user, I want the icon and colour choices, the type
    control and every button in the editor labelled and their selection
    announced.

### Reports: the two charts

16. As a user, I want both charts to always end at the current month, whatever
    month is selected above them, so that I always see the latest months.
17. As a user, I want the month selector to keep changing the pie and the lists
    under it, so that I can look at a past month's categories and biggest
    transactions.
18. As a user, I want the income-vs-expenses chart to show four months at a
    time with the current month at the right edge, so that the bars are wide
    enough to read.
19. As a user, I want to scroll the chart sideways into the past over twelve
    months, so that I can compare older months.
20. As a user, I want the chart to open showing the newest months, so that I do
    not have to scroll first.
21. As a user, I want the current month drawn in the lighter shades with an
    emphasised label, so that I do not mistake a month in progress for a drop
    in spending.
22. As a user, I want to tap a bar and see its value on top of it, so that I
    do not guess it from the gridlines.
23. As a user, I want tapping another bar to move the value there, and tapping
    the same bar again or the chart's background to hide it.
24. As a user, I want a month with nothing in it to show 0 when tapped.
25. As a screen-reader user, I want each bar to announce its month, its series
    (income or expenses) and its value, and whether it is the one selected.
26. As a user, I want to drag a finger along the spending trend and read the
    month and amount under it, so that I can read any month exactly.
27. As a user, I want the marker to snap to months, so that it lands on a
    month's point and never between two.
28. As a user, I want the marker to stay on the last month I touched when I
    lift my finger, so that I can read it without holding the phone still.
29. As a user, I want the month and amount in the card's title row, so that
    the readout never covers the line or runs off the chart.
30. As a user, I want a thin vertical guide line through the marked month, so
    that I see which month I am reading.

### Reports: the pie

31. As a user, I want to tap a slice to select it until I tap it again or tap
    elsewhere, so that I can look at it without holding my finger down.
32. As a user, I want the selected slice to pull out of the pie and the others
    to fade, so that I see which one I picked.
33. As a user, I want the category's name outside the pie next to its slice and
    its amount inside, so that long names fit.
34. As a user, I want the amount's share of the month's spending inside the pie
    too, so that I know how much of the month it is.
35. As a user, I want the pie a third bigger, so that what it shows inside is
    readable.
36. As a user, I want the category's row in the top-categories list highlighted
    at the same time, and tapping a row to select its slice, so that the two
    views agree and screen-reader users can select a slice.
37. As a user, I want an "Other" slice for every category beyond the five
    biggest, so that the pie adds up to the month.
38. As a user, I want the total, the caption and the comparison chip back when
    nothing is selected.

### Remove all transactions

39. As a user, I want a Settings button that removes all transactions, so that
    I can start a new period without removing the app.
40. As a user, I want a backup saved on the device before anything is removed,
    so that I can undo.
41. As a user, I want to be told how many transactions and transfers will be
    removed and the name of the backup file before I confirm, and the same
    counts after it is done.
42. As a user, I want nothing removed if the backup cannot be saved.
43. As a user, I want transfers removed too, so that every account's balance is
    its opening balance again.
44. As a user, I want accounts, categories, budgets and recurring rules kept,
    so that I do not have to set them up again.
45. As a user, I want to restore the last backup from Settings, so that I can
    undo without hunting for a file.
46. As a user, I want to share a copy of the backup, so that it is somewhere I
    can see outside the app.
47. As an iPhone user, I want the app's documents visible in the Files app, so
    that I can see the backup there.
48. As a user, I want the budget alerts able to fire again in the current month
    after a removal, so that new spending is warned about.
49. As a user, I want the removal to survive closing and reopening the app.

### The app icon

50. As a user, I want an icon made for this app, so that I find it on my home
    screen.
51. As a user, I want the same mark on the splash screen and on the About card,
    so that the app looks like one thing.

## Implementation decisions

### Organisation and strings

- v2 lives in the same app and repository. No second copy of the code, no
  separate branch: tickets commit to `main` after each one, never pushed.
- **All v2 strings are added to both dictionaries up front, in one ticket**
  (English in the source dictionary, Russian to match, parity checked by the
  compiler and the i18n smoke test). The later tickets do not edit the
  dictionaries. A ticket that finds a string missing says so in its Outcome
  section; the orchestrator adds it between waves.
- Categories, the bar chart, the trend, the pie, the data rows and the icon
  each own separate files, except for the Reports screen and the Settings
  screen, which several tickets edit one after another (see `issues/README`).

### Categories

- **No schema change.** A category already stores its translated-name key, a
  literal name, an icon, a colour and a type. The migration count stays at 1.
- **Renaming.** A category's name, icon and colour can change; its type cannot.
  Renaming a predefined category clears its translated-name key, so it becomes
  a custom category: the typed name is shown as typed in every language (the
  app's rule that user text is never translated). Changing only the icon or
  the colour keeps the translated name.
- **Name rule.** A name is required (trimmed, not empty) and at most 40
  characters, enforced by the field. Two categories may share a name.
- **Deletion plan.** A pure function looks at the category and the user's data
  and returns one of three outcomes: nothing uses the category (it may have a
  budget, which is deleted with it); it is used by transactions and/or recurring
  rules, and the candidates of the same type the user may move them to; or it
  is the last category of its type, which cannot be deleted.
- **Moving and deleting** happens in one database transaction: the category's
  transactions and recurring rules point at the chosen category, its budget is
  deleted (its scheduled alert is cancelled, as the Budgets screen does), and
  the category is deleted. The moved transactions count against the target
  category's budget if it has one. The target category's own budget cap is not
  changed.
- **Icon set and palette.** The editor offers a fixed set of 24 glyphs from the
  icon font the app already uses; it contains every glyph a predefined category
  uses. The palette is the colours of the predefined categories. A test checks
  that every glyph in the set exists in the icon font and that every predefined
  category's glyph and colour are in the set.
- **Screen.** Settings' Manage group gets a "Categories" row that opens a
  full-height screen in the style of the Accounts screen: a list mode with two
  groups (Expenses, Income), each row showing the category's glyph in its
  colour and its name, and an add button; an editor mode with the name field,
  the type control (only when adding, with a hint that the type cannot be
  changed later), the glyph chips and the colour chips, and Cancel and Save at
  the bottom; a delete action in the editor. The delete action is disabled,
  with the reason as its caption, for the last category of a type. For a used
  category, the confirmation names what uses it (counts) and shows the
  candidate categories as chips; choosing one and confirming moves and deletes.
  The name field stays above the keyboard with the app's shared hook. The
  transaction form gets no shortcut for creating a category in v2.

### Reports: the two charts

- **Month selector.** It drives the pie, the top-categories list, the
  biggest-transactions list and the comparison chip. Both charts always use
  the twelve months ending at the current calendar month.
- **Income vs expenses.** The plot area is a horizontal scroll view over twelve
  month cells, four of which fill the plot's width; the chart opens scrolled
  to its end so the current month is at the right edge. The gridlines and their
  value labels stay fixed while the cells scroll. Each cell holds an income bar
  and an expenses bar side by side (income on the left, as today) and the
  month's short name under it. The current month's bars use the chart's lighter
  shades and its label is emphasised. The chart's height is unchanged.
- **Bar press.** A tap on a bar's cell (the full plot height, so a month with
  nothing in it answers too) selects that bar; the value is drawn on top of the
  bar in the chart-label text role with tabular figures, and never above the
  plot's top. A tap on another bar moves the value; a tap on the same bar or on
  the plot's background clears it. A zero value is shown as 0 at the baseline.
  Each bar is an accessible button announcing its month, series and value, and
  whether it is selected.
- **Spending trend.** The chart has a selected month, the current month until
  the user touches the chart. A touch that starts or moves on the plot selects
  the month whose point is nearest to the finger. The marker sits on the line
  at the selected month, with a thin vertical guide line through it; the single
  end marker of today is replaced by it. The card's title row carries a chip
  with the selected month's short name and its amount, in the trend-chip text
  role. The marker stays on the last month touched when the finger leaves. The
  chart's summary for screen readers keeps describing the whole chart and adds
  the selected month.
- **Geometry is pure and tested.** The bar cells' widths and positions, the
  initial scroll offset, the value label's vertical position, and the nearest
  trend point to a horizontal position live in the domain layer with tests, in
  the style of the existing trend-chart geometry.

### Reports: the pie

- **Size.** The pie is 224 wide (from 168, a third larger); the hole is inset
  26 from the edge, so the ring is 26 thick and the hole 172 wide. The centre
  rows keep the width limits computed from the hole's circle and the measured
  text heights.
- **"Other" slice.** When more than five categories have spending in the month,
  the slices are the five biggest plus one slice for the sum of the rest, in a
  neutral colour of the theme, labelled "Other". The top-categories list below
  the pie is unchanged and shows every category.
- **Selection.** A tap on the pie is resolved to a slice by geometry: the
  distance from the centre says whether the tap is on the ring, and the angle
  says which slice. Tapping a slice selects it until the same slice is tapped
  again, the card's empty area is tapped, or the month changes. Tapping a row
  of the top-categories list selects that category's slice the same way.
- **Drawing.** The selected slice's arcs are translated 8 points outward along
  the middle of their angle; the other slices are drawn at 45 percent opacity.
  The hole then shows the category's amount in the total's text role and, as
  the caption, its share of the month's spending in the existing
  "percent of total" wording; the comparison chip is not shown while a slice
  is selected. The total, caption and chip return when the selection clears.
- **The name pill.** The category's name is drawn outside the pie in a pill
  with the category's colour dot, placed in the direction of the slice's
  middle angle just beyond the ring, and kept inside the pie card's content
  box; a long name may overlap the faded part of the pie rather than leave the
  card. The pill uses the surface colour, a 1px border in the category's
  colour and the label text role. The pie's container is taller than the pie
  by the pill's height above and below.
- **Screen readers.** The list rows are the accessible way to select a slice
  (they are buttons with a selected state). The pie's own label, while a slice
  is selected, names the category, its amount and its share.

### Remove all transactions

- **Scope.** Every transaction and every transfer of every account is removed.
  Accounts (with their opening balances), categories, budgets and recurring
  rules stay. An active recurring rule keeps posting on its next due date.
- **Backup first.** The app writes a backup in the existing JSON backup format
  to its own documents folder, named with the date and time (for example
  `hasabxesib-backup-2026-12-05-1430.json`), and keeps only the latest one
  (older backups with that name pattern are removed). Only after the file is
  written is anything removed, in one database transaction. If the backup
  fails, nothing is removed and the user is told.
- **Budget alerts.** The record of budget alerts already fired is cleared with
  the removal, so alerts can fire again for new spending in the current month.
- **Settings.** The Data group gets "Remove all transactions" (in the danger
  colour, like the other destructive rows) and "Restore last backup" (shown
  only once a backup exists, with the backup's date as its caption).
- **Messages.** The confirmation names the counts and the backup file, with
  Cancel and Remove. The done message names the counts and the file again and
  offers "Share a copy" (the share sheet, as the exports do) and OK. The
  failure message says the backup could not be saved and nothing was removed.
  The restore confirmation says everything in the app is replaced by the backup
  from that date; its done message is the import's.
- **iOS.** The app's document folder is shared with the Files app (the two
  standard Info.plist keys), so the backup is visible there.
- **Known risk.** In Expo Go the JSON import's bulk write has been seen to
  revert after a restart (see the v1 handoff). This removal is a bulk write of
  the same kind, so its phone check must include closing and reopening the app.

### The app icon

- **The look (the user's pick, 2026-12-05, from the prototype page
  `prototypes/icon-candidates.html`):** the Reports pie with its slice at the
  top left replaced by a credit card. A ring sector of two thirds (from 15° to
  255° clockwise from 12 o'clock) in the Dusk gradient (indigo, violet, pink),
  and a grey credit card in the gap at the top left, tilted 45° to the left so
  its long side follows the circle, with its stripe cut out so the navy shows
  through (the page's `C3` mark). The exact geometry and colours are recorded
  in ticket 07. The user's reasons: the pie is the app's own shape and the
  card stands for money. (The user first picked a dollar sign in that place,
  `C1`, then saw the card and preferred it; `C1` stays on the page.)
- The mark is drawn once and rendered into every image the app config
  references: the general icon (1024), the Android foreground, background and
  monochrome layers, the favicon and the splash icon. The Android background
  is the Dusk navy already configured.
- The images are produced by a script kept with the v2 planning files, with no
  new dependency: either the system's QuickLook renderer (cropping its
  letterboxed output) or a small dependency-free rasteriser written for the
  mark.
- The About card on Settings shows the icon at 48 points above the app's name
  and version.

### The splash screen

- The splash shows the mark on the Dusk navy and, once the app's fonts are
  loaded, a short phrase at the bottom in the app's language, in the display
  face: "Every penny counts." in English and "Копейка рубль бережёт" in
  Russian (the user's idea: every small sum matters on the way to wealth; the
  user may replace the wording, which is one entry per dictionary).
- The splash view replaces the native splash screen without a frame of
  another colour between them, and the app appears once the fonts are loaded
  and at least 1200 ms have passed (a number the user can change).

## Testing decisions

- A good test exercises behaviour through the existing seams: the pure domain
  modules (the source of truth for plans, geometry and rules), the architecture
  test (money, type tokens, radii, forbidden libraries) and the i18n smoke test
  (dictionary parity). No new seam is introduced; the database and the screens
  are exercised on the phone.
- Prior art: the deletion plan follows the shape of the recurring and accounts
  domain functions; the chart geometry follows the trend-chart geometry tests;
  the pie geometry extends the existing pie tests; the backup file naming and
  retention follow the export tests.
- Each ticket runs the type check, the linter on its files and its test files;
  the orchestrator runs the full checks on the combined tree after each wave.
- Nothing is claimed as verified on a phone. Each ticket lists what the user
  has to check there; the user does one phone pass at the end, as in Phase 6.

## Out of scope

- Changing a category's type; merging the budget of a deleted category into
  another; a shortcut for creating a category on the transaction form.
- A bottom-sheet presentation for any screen; opening a category's transactions
  from the pie.
- Editing the backup format or the import and export flows, other than adding
  the local backup and its restore.
- A dark-mode variant of the icon; a new splash layout.
- Per-account currencies, a web target, cloud sync, and any v1 fix.

## Further notes

- The "Other" slice and the pie's bigger size change what the Reports screen
  shows in the current month for everyone; the comparison chip and the lists
  keep their behaviour.
- Words added to the glossary: custom category, scrubbing, selected slice,
  local backup, remove all transactions.
