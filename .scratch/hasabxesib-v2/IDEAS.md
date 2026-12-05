# HasabXesib v2 — the user's notes (2026-12-05)

Status: notes only. Nothing here is specified, designed or built. The user
will start v2 in a fresh session with the ask-matt flow: grill the idea first,
build prototypes where a question needs a runnable answer, then the spec and
the tickets. Do not start v2 unprompted.

## Working rules for v2 (user decisions of 2026-12-05)

- **Everything new is v2 work.** Any new request the user makes from now on is
  added to this file and built as v2. v1 (`.scratch/hasabxesib-v1/`) gets only
  fixes to what it already has.
- **Every subagent runs on DeepSeek v4.1 flash with max thinking** (alias
  `deepseek-v4-1-flash-1017` in the user's `~/.vibe/config.toml`), until the
  user says otherwise. In this harness that means spawning each implementer and
  each reviewer with `config_name: "deepseek"`, the profile in
  `.vibe/agents/deepseek.toml` at the repository root; a child spawned without
  it runs on the main session's model instead. Details are in the "Standing
  rules" section of `.scratch/hasabxesib-v1/HANDOFF.md`.

## What the user asked for (their words, lightly ordered)

1. **Categories:** add, edit and delete categories, under the Settings screen.
2. **Reports:** the screen has two charts, "Income vs expenses" and "Spending
   trend".
   - **Both charts keep the latest months when an earlier month is selected.**
     Today, selecting November makes both charts show data up to November. The
     latest month should stay.
   - **Income vs expenses:** show the latest four months (the current month and
     the three before it) and let the user scroll horizontally to other months.
     Eight columns are visible on the chart (four months, two bars each). Each
     bar is pressable, and pressing it shows the bar's value on top of the bar.
   - **Spending trend:** interactive. While the user keeps a finger on the chart
     and moves along it, the chart shows the values for the point under the
     finger. The user is not sure what this is called and asked to be grilled,
     or shown a prototype, in the v2 session (not before).
3. **Settings: a button that removes all transactions.** Before removing, the
   app saves a backup locally on the device and tells the user; only then are
   the transactions removed. It removes transactions only: categories and
   budgets stay (the user listed these two; accounts and recurring rules were
   not mentioned, see the questions).
4. **Reports: a pie that answers a press.** The "Spending by category" pie
   reacts to a press on one of its slices: that slice is highlighted, and the
   screen shows which category it is and how much was spent on it.
   - **The pie gets bigger, by at least 30%.** It is 168 points wide today, so
     at least about 218.
   - **Where the name and the amount go.** Either the pie is big enough to
     carry long category names inside it, or, which the user thinks is the
     better way, the category's name is shown outside the pie next to the
     pressed slice and its amount is shown inside the pie.
5. **The app's own icon.** The app needs an icon of its own; today it has none
   that was made for it.

## How v2 is organised (proposal of the orchestrator, for the user to confirm)

The user suggested calling this work "v2" and doing it "in that folder".

- **v2 is the name of the next body of work, in the same app and the same
  repository.** The v1 code stays the base, and `app.json`'s version becomes
  2.0.0 when v2 ships. A second copy of the code would double every fix from
  here on.
- **What gets its own folder is the planning.** `.scratch/hasabxesib-v2/`
  holds this file, and will hold the glossary additions, the spec, the tickets
  and the prototypes of v2, as `.scratch/hasabxesib-v1/` does for v1.

## Questions for the grill session (not answered yet)

- **Categories:** can the predefined categories be edited and deleted too, or
  only custom ones? What happens to the transactions of a deleted category:
  are they moved to another category, or kept under an "Other" category? Is a
  budget on a deleted category deleted with it? Can the user change a
  category's type (expense or income), its icon and its colour?
- **Reports month selector:** if the two charts always show the latest months,
  what does the month selector control? Today it drives the whole screen (the
  pie, the biggest transactions, the comparison chip). Is it the pie and the
  lists only?
- **Income vs expenses:** does the chart open on the current month at its
  right edge, so the user scrolls left into the past only? Is the current
  month marked as unfinished?
- **Spending trend:** the usual name is "scrubbing": a finger on the chart
  moves a marker along the line, and a label shows the month and the amount
  under it. Should the marker snap to months? Should the label sit inside the
  chart or above the finger? What happens when the finger leaves the chart?
- **Remove all transactions:** does "all" mean every transaction of every
  account, including transfers between accounts? Do accounts and recurring
  rules stay, like categories and budgets? Where is the backup saved on the
  device (the app's own documents, which the existing JSON export and import
  use, or a shared folder such as Downloads), and in which format? How is the
  user told: a confirmation dialog that names the file and its location before
  the removal, and a message after it? Should the screen offer to restore from
  that backup afterwards? Should the button be protected by a second
  confirmation, like the delete confirmations elsewhere in the app?
- **Pressable pie:** does a press select one slice until the user taps
  elsewhere or taps the slice again, or is a slice highlighted only while the
  finger is on it? What does the pie show when nothing is pressed: the total
  and the comparison with the previous month, as today? How is the pressed
  slice highlighted: pulled a little out of the pie, while the others fade,
  outlined, or a combination? With the name outside the pie, where does a long
  name go when its slice is at the edge of the screen, and does the category's
  row in the list under the pie highlight at the same time? Does a press open
  the list of that category's transactions?
- **App icon:** what should it show, and in which style (flat, gradient, a
  symbol or letters)? Should it use the app's Dusk colours? Android shows the
  icon in different shapes depending on the phone's launcher, and iOS shows it
  as a rounded square; one drawing has to work in both. Should it have a
  separate look in dark mode, as iOS and Android both allow? Is the icon shown
  inside the app too (on the Settings "About" card)?
