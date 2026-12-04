# Prototype parity audit: app vs latest prototypes (2026-12-04)

Taken at commit `54b3c98`. The prototypes were last revised at `e5b7c81` (type
direction 02: Space Grotesk for display roles, Inter for everything else). The
app has not been updated since, so the prototypes are ahead of it.

**Scope:** layout, type and spacing (padding, margins, gaps, border widths,
corner radii). Colors, icons, wording and behavior are out of scope; a few
glaring ones are listed at the end.

**Method:** one read-only auditor per screen compared the whole prototype with
the whole screen file and the shared components it uses. Every row in the
per-screen reports quotes the value on both sides with `path:line`. 1px in a
prototype equals 1dp in the app. A sample of the most visible rows was checked
again by hand against the source and all held.

**Limits:** this compares values in code, not pixels on a device. No device
screenshots were taken. The prototypes show one static state each, so states
they do not show (editing, empty, errors) were not compared.

## Reports

This page is the index and the cross-screen summary. The row-by-row detail is
one file per screen, in `parity/`:

| Report | Screen |
|---|---|
| `parity/foundation.md` | Type roles across all screens, hard-coded type values in the app, shared spacing and radii |
| `parity/home.md` | Home tab (prototype variant A only) |
| `parity/transactions.md` | Transactions tab |
| `parity/budgets.md` | Budgets tab |
| `parity/reports.md` | Reports tab |
| `parity/settings.md` | Settings tab |
| `parity/transaction-modal.md` | New and edit transaction sheet |
| `parity/recurring.md` | Recurring rules list and new-rule form |
| `parity/accounts.md` | Accounts and transfers sheet |
| `parity/onboarding.md` | Onboarding steps 1 and 2 |

Visibility: **high** is noticeable at a glance on a phone, **medium** side by
side, **low** only when measuring.

## Totals

| Screen | Checked | Match | Differ | High | Medium | Low | Largest gaps |
|---|---|---|---|---|---|---|---|
| Home | 42 | 22 | 20 | 2 | 5 | 17 | No small currency prefix on the balance; fonts; spent column alignment |
| Transactions | 44 | 29 | 15 | 2 | 8 | 5 | Floating button size and position; extra "Filters" row; fonts |
| Budgets | 41 | 20 | 21 | 3 | 8 | 6 | List and chips in the opposite order; summary card overlaps the band |
| Reports | 64 | 41 | 23 | 1 | 8 | 9 | Spending ring is too thick; trend card height, gridlines and fill |
| Settings | 45 | 30 | 15 | 3 | 6 | 6 | Fonts; three data buttons carry icons; toggle size |
| Transaction sheet | 56 | 35 | 21 | 1 | 14 | 5 | Segmented control; date field; fonts |
| Recurring | 62 | 32 | 30 | 3 | 11 | 16 | Form replaces the list; no sheet handle or top corners; chip icons |
| Accounts | 32 | 16 | 16 | 3 | 10 | 9 | Transfer form replaces the list; sheet top edge; date field label |
| Onboarding | 36 | 22 | 14 | 3 | 7 | 4 | Currency list not split into "Popular" and "All currencies"; fonts |
| **All screens** | **422** | **247** | **175** | **21** | **77** | **77** | |

By axis, the 175 rows break down into 64 layout, 56 type and 55 spacing.

The structure is close on every screen: element order, insets of 18, card
padding and radii mostly match. The differences are concentrated in the themes
below.

## Cross-screen themes

### 1. Fonts are missing everywhere (24 rows, at least one per screen)

The app sets no font family anywhere, so every text role uses the system font.
The prototypes route all body and UI text to Inter and the display roles to
Space Grotesk: band titles, hero and summary figures, sheet titles and centered
amount inputs.

`parity/foundation.md` lists 49 type roles. 34 already match the prototypes on
size, weight, tracking and line-height, so most type rows are the family alone.
The 15 that differ are small: tracking on the hero balance and amount inputs
(-2 where the prototypes ease to -1.5), display weight on onboarding (800 where
the prototype says 700), four shared pieces that fall back to a generic size
(`SectionTitle`, `EmptyState`, `SegmentedControl`, and the transaction sheet's
Cancel label), the date field value, and the inactive tab label weight.

Doing this needs the two font packages (`@expo-google-fonts/inter`,
`@expo-google-fonts/space-grotesk`) and a type token split into display and
body roles. This is recorded as a verdict in `uiux-plan.md`.

### 2. The three sheet screens are built differently (transaction, recurring, accounts)

The prototypes show a bottom sheet: a grab handle, rounded top corners, a
visible strip of the dimmed screen above it, and an open form stacked below the
list in the same scroll. The app opens a full-height modal and swaps the list
out for the form (`recurring.tsx`, `accounts.tsx`). That one difference
accounts for most of the high rows on those screens. **Decided (2026-12-04):
the app keeps its full-height screens for now.** The sheet rows in those three
reports are accepted exceptions, and a bottom-sheet presentation is a
candidate for a later wave.

### 3. Shared controls (fix once, every screen benefits)

| Control | Prototype | App | Seen on |
|---|---|---|---|
| Segmented control | 46 tall, 4px gutter, 15px labels, arrow glyphs | No gutter or arrows, 16px/700 labels | Transaction sheet, recurring |
| Date field | Radius 18, padding 16, "Date" label inline in the row | Radius 14, padding 14, caption above the row | Transaction sheet, recurring, accounts |
| Toggle | 52 x 32, 1px border, 24px knob | 50 x 30, no border, 26px knob | Settings |
| Tab dock | Radius 26, 22px icons, regular inactive labels | Radius 22, 21px icons, heavier inactive labels | All tabs |
| Floating action button | 58px, right 18, lifted above the dock | 56px, right 20, bottom 20 | Transactions |
| Category chip icon | Bare 16px icon | 36px tinted badge, chips about 20dp taller | Recurring |

### 4. Screen-level layout gaps

- **Budgets:** the prototype shows the budget list first and the "New budget"
  chips last; the app has them the other way round. The summary card should
  sit 18px below the band; the app overlaps the band by 32.
- **Reports:** the spending ring is a thick band with a small center hole; the
  prototype has a thin ring with a wide open center. The trend card is shorter
  and narrower than the prototype's, with two gridlines instead of three, no
  area fill and a dot on every point.
- **Onboarding:** step 1 splits the currency list into "Popular" and "All
  currencies"; the app shows one flat list.
- **Home:** the balance has no small currency prefix in front of the figure,
  and the spent-this-month column is center-aligned where the prototype
  bottom-aligns it.
- **Transactions:** the app shows a "Filters" disclosure row on load; the
  prototype has none.
- **Settings:** the three export and import buttons carry icons; the prototype
  shows labels only.

### 5. Spacing values are not tokenized

The app defines spacing tokens of 4, 8, 16, 24 and 36, but only the 16 token is
used (4 times). 18 is the most common spacing in the app and is written as a
literal in at least 42 padding and margin declarations. The foundation report
also finds no token for the radii 18, 24, 26, 28 and 36 that the prototypes
reuse, and 38 literal `borderRadius: 9999` beside 27 uses of the "full" radius
token. Adding these tokens first would make the spacing rows cheaper to fix.

### 6. Elements the app shows that the prototypes do not

The prototypes are static mockups and do not show editing or empty states.
**Decided (2026-12-04): keep these elements.** Their rows are accepted
exceptions:

- Transactions: the "Filters" disclosure row, a Reset button in the empty state.
- Budgets: the budget editor card (amount input with Cancel, Save, Delete) and
  the list of spending without a budget.
- Transaction sheet: the conversion hint in edit mode and the Delete button.
- Recurring: the "Rules" section row and the Close button in the list-only state.

## Outside the three axes (noted, not audited)

Several auditors reported the same color differences, so they are recorded
here as candidates for a separate decision:

- Four dark-theme colors differ from the prototypes: surface, border, secondary
  text, and the second accent color (the app's is a deeper violet).
- The floating action button is a flat color in the app and a gradient in the
  prototypes.
- The tab dock's shadow in dark theme uses the light-theme value, so the dock
  reads flat.
- Smaller: expense amounts use a hyphen instead of a true minus sign, chart
  axis labels are full currency strings instead of bare figures, and a few
  labels differ in wording (onboarding kicker and "Back" versus "Skip", "Your
  budgets" versus "Budgets", "Note" versus "Note (optional)").

## Decisions (user, 2026-12-04)

1. **Display weight: 700** for every display role. Space Grotesk is only
   published up to weight 700; the 800 written in most prototypes is not a
   real weight.
2. **Sheet screens: keep the app's full-height screens** for now. The rows
   about sheet chrome, and about the form replacing the list, are accepted
   exceptions in the transaction, recurring and accounts reports. A
   bottom-sheet presentation is a candidate for a later wave.
3. **Extra elements: keep them.** The elements in theme 6 stay, and their
   rows are accepted exceptions.
4. **Colors: separately.** Nothing under "Outside the three axes" belongs to
   this wave; those items stay open for a later one.

## Decided later: the Reports spending ring stays a solid pie

The Reports prototype still draws the thin dashed ring. The app's solid pie
was built later, at the user's request, so here the prototype is behind the
app. On 2026-12-04 the user decided that the solid pie stays: the ring row in
`parity/reports.md` is an accepted exception.

## Tickets

The breakdown was approved on 2026-12-04. The tickets are in the `issues`
folder, numbered in dependency order:

| Ticket | Title | Blocked by | Closes the rows of |
|---|---|---|---|
| 42 | Fonts and design tokens | none | Type roles and shared spacing (foundation report) |
| 43 | Shared controls match the prototypes | 42 | The shared-control rows across the reports |
| 44 | Home matches its prototype | 42, 43 | `parity/home.md` |
| 45 | Transactions matches its prototype | 42, 43 | `parity/transactions.md` |
| 46 | Budgets matches its prototype | 42, 43 | `parity/budgets.md` |
| 47 | Reports matches its prototype | 42, 43 | `parity/reports.md`, except the solid pie |
| 48 | Settings matches its prototype | 42, 43 | `parity/settings.md` |
| 49 | Onboarding matches its prototype | 42 | `parity/onboarding.md` |
| 50 | Transaction screen matches its prototype | 42, 43 | `parity/transaction-modal.md` |
| 51 | Recurring matches its prototype | 42, 43 | `parity/recurring.md`, except the sheet rows |
| 52 | Accounts and transfers matches its prototype | 42, 43 | `parity/accounts.md`, except the sheet rows |

The frontier is ticket 42. Once it is done, tickets 43 and 49 can start, and
the other screen tickets follow 43. Each screen ticket is worked in a fresh
session with `/implement`, and closes with device screenshots next to the
prototype.
