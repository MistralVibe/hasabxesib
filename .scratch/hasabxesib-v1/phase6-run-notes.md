# Phase 6 run notes: decisions made without asking (night of 2026-12-04)

The user asked for the remaining tickets (43 to 52) to be implemented by
subagents while away, and said: decide any open question yourself, note it
here, and report everything at the end. Each entry says what was decided and
why. Anything the user may want to reverse is marked **reversible**.

## Before the run

1. **Work in the shared project folder, not in separate copies.** The
   orchestration skill (`implement-spec`) gives each implementer its own copy
   of the repository. That was not used, for two reasons: a copy outside the
   project folder needs the user's approval for every file access, and the
   user is asleep; a copy inside the project folder would be picked up by the
   test runner and the linter. Instead, implementers work at the same time in
   the one project folder, each owning its own files and committing only those.
2. **Every ticket is committed straight to `main`.** The skill lands tickets on
   a separate integration branch first. The project rule in AGENTS.md is to
   commit each ticket to `main`, and nothing is pushed.
3. **One Android export per wave, run by the orchestrator.** Running exports at
   the same time in one folder would overwrite each other's output, so
   implementers run the type check, the linter and the tests only.
4. **Only the orchestrator edits the handoff file.** Two implementers appending
   to the same file would conflict. Implementers report their items for the
   phone pass, and the orchestrator adds them.
5. **Wave order:** tickets 43 and 49 first (the user's request), then the other
   eight at the same time, once the first wave passes all checks.
6. **One code review at the very end,** over all tickets together, as the
   orchestration skill describes, instead of one review per ticket.
7. **No phone checks.** This is the user's earlier decision (handoff file):
   one pass on the phone after all tickets are code complete. Nothing in this
   run is verified on a phone.

## During the run

### Ticket 49 (Onboarding), committed as `a1d35d1` and `5bbdc15`

8. **"Popular" currencies are TMT, USD and EUR,** the group the prototype
   shows. No such list existed, so the implementer added a small tested helper
   that splits the currency list into the two groups.
9. **The space under the buttons stays 26 as a minimum, plus the phone's own
   bottom inset.** The prototype has no home indicator; a fixed 26 could put a
   button under the indicator on an iPhone.
10. **The two sky glows are drawn as a clipped diagonal gradient.** React
    Native has no radial gradient, and blur effects are banned (ADR-0005).
11. **The ticket text was wrong and the prototype was followed.** The ticket
    said both new group headings ("Popular", "All currencies") would use the
    display font. The prototype sets them in the body font, Inter; only the
    two screen titles and the budget amounts use Space Grotesk.
12. **One optional property was added to the shared category icon** (a badge
    size), and one type role and two dictionary entries were added. Nothing
    existing changed meaning.

### Ticket 43 (Shared controls), committed as `0a9e9d4` and `e9bba97`

13. **The Settings theme switch now uses the shared segmented control,** in a
    compact size that keeps the Settings prototype's own numbers (40 tall,
    14 labels, gradient fill). The ticket said to bring it "in line", which I
    read as "use the shared component".
14. **The date field keeps one height, 54, on every screen.** The Recurring
    and Accounts prototypes show 48 and 50. The label follows each prototype:
    a caption above the field on Recurring, "Date" inside the field on
    Accounts, none on the Transaction screen.
15. **The floating button sits 21 above the tab bar** (the prototype's value)
    on both Home and Transactions.
16. **Rows deliberately left for the per-screen tickets:** the icon badge
    sizes, the border widths, and the gap between the Settings About card and
    the tab bar.

### Check after wave 1 (tickets 43 and 49 together, at `e9bba97`)

Types and lint clean, 109 tests in 15 suites pass, and the Android export
succeeds.

### Wave 2 (eight implementers at the same time, one per screen)

17. **Transaction screen (`bcca1d2`): Save and Cancel sit at the bottom of the
    screen** when the form fits, as in the prototype, and scroll with the form
    when it does not. The note field's icon is the icon set's three-line
    icon, standing in for the lines the prototype draws.
18. **Home (`6329481`): the small currency code in front of the balance uses
    the body font (Inter, 16, weight 600).** The prototype inherits Space
    Grotesk there, but only weight 700 of that font is loaded. The list also
    keeps a larger bottom space (89) so the last row is not hidden by the
    floating button.
19. **Settings (`d02ac0d`): the tab bar sits in the page flow, not floating
    over it,** so the gap between the About card and the tab bar is made with
    a bottom padding of 24.
20. **Budgets (`c2bdd65`): two text sizes of 12.5 from the Budgets prototype
    were added as roles.** The audit's foundation table had 13 for them; the
    prototype was followed.
21. **Recurring (`fdba84a`): the converted-amount line (shown with "≈") stays.**
    It is an element the prototype does not show, like the ones the user chose
    to keep. Removing it later is a one-line change. Recurring also keeps its
    own bordered Expense and Income segments instead of the shared control,
    because the shared control is a different style and would have broken four
    other measurements on that screen.
22. **Transactions (`b99aad8`): all text on the screen moved to the type
    roles,** not only the two rows the audit named, so no text is left in the
    system font. The ring around the empty-state icon is drawn on this screen
    only, because only this prototype shows it.
23. **Accounts (`c53a66f`): the raised currency code is placed in front of the
    total balance,** which is what the prototype shows. The ticket said the
    transfer amount; the prototype was followed. Open for the user: the note
    field is 50 high next to the 54-high date field, as the prototype draws
    them; making them equal is a small change.
24. **Reports (`99bca4f`): the trend chart labels use the bar chart's bare
    figures** (for example "3,000.00") instead of full currency strings. Full
    strings only fit the old, wider label column. **Reversible:** one format
    call in the Reports screen. The trend chart's geometry (three gridlines,
    the area fill, the end marker) moved into a new tested module,
    `src/domain/trendChart.ts`, and one type role was added for the trend chip
    figure. The solid pie stays, as the user decided.

### Check after wave 2 (tickets 44-48 and 50-52 together, at `99bca4f`)

Types and lint clean, 143 tests in 19 suites pass, and the Android export
succeeds.

### Code review (one review over tickets 43-52, fixed point `806d6cf`), fixed in `696c77d`

25. **The status-bar strip on Reports, Settings and Onboarding now sits on the
    page background,** as in every prototype and as Home, Transactions and
    Budgets already did. The audit had a row for this on Home only; the
    reviewer found the same gap on three more screens.
26. **Reports and Budgets end 26 and 24 above the tab bar** instead of 96. The
    96 was needed when the tab bar floated over the page; it now sits in the
    page flow, so the old padding left an empty run of about 110.
27. **Transactions and Accounts draw their card, chip, pill and field edges
    1px thick,** as the prototypes do, instead of hairlines. The shared Card,
    DateField and SegmentedControl still draw hairlines (left for the user).
28. **The gap above the transaction screen's date field is 26 again** (ticket
    50 had made it 24). 26 is now a spacing token (`spacing.xxl`), used there
    and under the last card on Reports.
29. **The floating add button is one shared component** (`FloatingAddButton`),
    used by Home and Transactions. The button on Transactions now carries the
    theme's floating-button shadow (an accent-tinted glow, as on Home) instead
    of a plain grey one.

Check after the review fixes (at `696c77d`): types and lint clean, 144 tests
in 19 suites pass, and the Android export succeeds.

### Tickets 53-56 (the Phase 6 device-pass findings), 2026-12-05

Four implementers, one per ticket (53, 54 and 55 at the same time, then 56).
The Android export was not run for this wave: the user runs Expo and checks on
the phone.

30. **Recurring (`cb00d1e`): skip and undo leave the stored `nextDueDate`
    alone.** The screen derives the "Next" line from the first unskipped date
    (`nextUnskippedDueDate`), so the auto-post logic and the stored rule are
    unchanged and nothing needs a migration. A skipped date stays visible only
    while it is inside the queue's window (from after today to the third
    unskipped date).
31. **Transactions (`c211262`): the 14 gap is a new token, `spacing.stack`,**
    not `spacing.dock` (that one means the tab dock's margin, and the floating
    button's clearance is computed from it). The ticket's 14 was built although
    the prototype puts 18 above its list; switching is a one-token change on
    the first date header.
32. **Ticket 56 covers every input (user decision), through one hook**
    (`useKeepFocusedInputAboveKeyboard`). Budgets and Onboarding step 2 now
    also pad their scroll container under the keyboard, as the three forms
    already did. The Onboarding step-1 currency search is not wired: it sits
    in the fixed header, above the list, where the keyboard cannot reach it.

Check at `2a41561`: types and lint clean, 165 tests in 20 suites pass.

### Phone pass of the user and the two follow-ups (2026-12-05)

The user accepted tickets 53, 54 and 55 on the phone and reported two findings.

33. **The keyboard scroll corrects itself (`6047f49`).** The first version
    scrolled once, 50 ms after the keyboard event. On Android the window is
    still shrinking to the keyboard at that moment, so the scroll view
    clamped the scroll to the range of its old frame and nothing scrolled
    again afterwards (the note input showed only its top border). The hook
    now re-measures after each scroll, up to three scrolls, and stops as
    soon as the input is clear.
34. **The reminder time is a wheel picker, built in the app (`b3a2e56`,
    `cc934c5`).** The user asked for an iOS-style time picker and no text
    input. It is two snapping lists in the calendar sheet's style, with no
    new dependency; a datetimepicker was not added because of the install
    risk on this network and because the native pickers do not follow the
    app's design tokens. The wheels are 24-hour because the setting is
    stored as "HH:MM". After a pick, the "Custom" chip shows the time.

Check at `cc934c5`: types and lint clean, 186 tests in 21 suites pass.

35. **The keyboard's top edge is converted into window coordinates on Android
    (`df4bee5`).** The test phone reports the keyboard event's `screenY` from
    the top of the screen while `measureInWindow` counts from the top of the
    app window (about one status-bar height lower), so an edge used as it is
    left a field that much behind the keyboard. `keyboardTopInWindow` moves it
    by the height the screen has over the window; both keyboard hooks use it.
    Found with a temporary development log of the measured frames, removed
    after the user confirmed the fix.

Follow-ups from the review, left for the user (judgement calls, none changed):
the keyboard listener and settle timer are duplicated between
`useKeyboardInset` and the new hook; `skipRecurringOccurrence` and
`unskipRecurringOccurrence` repeat the same shape in the store; the hook's
8-point gap is a named constant rather than a spacing token.

### Left for the user (not changed, with the reason)

- **Reports trend chart:** the lowest gridline is zero; the prototype draws it
  at the lowest value (150). The trend labels are bare figures (decision 24,
  reversible). Both change how the chart reads, which is better judged on the
  phone than changed blind.
- **Reports trend plot** starts 36 from the left edge instead of the
  prototype's 20, so that labels of eight characters fit.
- **The shared Card, DateField and SegmentedControl still draw hairline
  borders;** the screens moved to 1px override the Card locally. Making the
  shared pieces 1px everywhere is a small follow-up.
- **Date field heights differ within one form** on Recurring (54 next to 48)
  and Accounts (54 next to 50): decisions 14 and 23.
- **Older duplication the reviewer noted, not created by this wave:** three
  copies of the form error reset (`clearErrors`), two identical
  reminder-scheduling calls in Settings, three status colour cascades in
  Budgets, and the sky band copied across six screens.
- The reviewer did not check in full: Reports bar-chart rows 10-11, the
  Accounts account editor and the Recurring list rows. They are covered by the
  ticket implementers' own checks and by the phone pass items.
