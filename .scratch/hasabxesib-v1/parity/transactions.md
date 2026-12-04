## Transactions (tab)
**Verdict:** The screen is structurally close to the prototype: sky band, search pill, Type and Month chip groups, the single rounded grouped list, the FAB and the five-item dock all appear in the same order with matching insets (18), paddings, radii (28 / 22 / pill) and type sizes and weights. The biggest gaps are the FAB (56 vs 58 wide, 20/20 edge offset vs 18/104, 28 vs 30 glyph) and elements the app adds on load that the prototype does not show (a "Filters" disclosure row between the Month chips and the list; a Reset button and a bare icon replacing the bordered ring in the empty state). The two roles the prototype routes to Space Grotesk (screen title, month chip) render in the system font, and the dock is slightly tighter (6 vs 14 top margin, 22 vs 26 radius, 21 vs 22 icons, heavier inactive labels).

**Checked:** 44 elements; 29 match; 15 differ.

| # | Element | Prototype | App | Axis | Visibility | Fix direction |
|---|---|---|---|---|---|---|
| 1 | "Filters" disclosure row between Month chips and list | Not present; Month group is followed directly by the list @ prototype-transactions.html:243-249 | Present on load: full-width row, radius 16, padding 16/12 @ app/(tabs)/transactions.tsx:275-299, 480-491 | layout | high | Remove or relocate; prototype has none |
| 2 | FAB offset from screen edge | right 18, bottom 104 (above the dock) @ prototype-transactions.html:133 | right 20, bottom 20 @ app/(tabs)/transactions.tsx:553 | layout | high | Right 18; lift above the dock |
| 3 | Screen title "Transactions" — font family | Space Grotesk (display) @ prototype-transactions.html:184-185 | System font; fontFamily not set @ app/(tabs)/transactions.tsx:436 | type | medium | Apply Space Grotesk to display roles |
| 4 | FAB size | 58 × 58 @ prototype-transactions.html:133 | 56 × 56 @ app/(tabs)/transactions.tsx:553 | layout | medium | Match 58 × 58 |
| 5 | Category badge | 38 × 38 circle @ prototype-transactions.html:112 | 36 × 36 circle @ src/components/ui/CategoryIcon.tsx:17 | layout | medium | Badge 38 × 38 |
| 6 | Empty-state icon | 56 × 56 ring with 1px border, 26px glyph @ prototype-transactions.html:125-127 | 44px bare Ionicons glyph, no ring @ src/components/ui/EmptyState.tsx:20 | layout | medium | Draw 56 ring with border |
| 7 | "Reset" button under no-results card | Not present; empty state is icon + title + body @ prototype-transactions.html:229-234 | Present when a filter is active: pill button, padding 14/22 @ app/(tabs)/transactions.tsx:383-385, src/components/ui/Button.tsx:44 | layout | medium | Hide in the filtered empty state |
| 8 | Tab dock outer margin | margin 14 on all sides @ prototype-transactions.html:140 | paddingHorizontal 14, paddingTop 6 @ app/(tabs)/_layout.tsx:98 | spacing | medium | Top margin 14 |
| 9 | Tab dock corner radius | 26 @ prototype-transactions.html:140 | radii.lg = 22 @ app/(tabs)/_layout.tsx:43, src/theme/tokens.ts:109 | spacing | medium | Dock radius 26 |
| 10 | Inactive tab label weight | 400 (default; only .on is 700) @ prototype-transactions.html:145-149 | 600 unfocused, 700 focused @ app/(tabs)/_layout.tsx:68 | type | medium | Inactive label weight 400 |
| 11 | No-results card padding | 44 vertical, 24 horizontal @ prototype-transactions.html:124 | 12 all round + inner paddingVertical 32 (44 vertical, 28 horizontal) @ app/(tabs)/transactions.tsx:545, src/components/ui/EmptyState.tsx:35 | spacing | low | Card padding 24 horizontal |
| 12 | Month chip text — font family | Inter (body/UI) @ prototype-transactions.html:182 | System font; fontFamily not set @ app/(tabs)/transactions.tsx:445 | type | low | Apply Inter to UI text roles |
| 13 | FAB glyph | "＋" text, 30px, weight 300 @ prototype-transactions.html:135 | Ionicons "add", size 28 @ app/(tabs)/transactions.tsx:408 | type | low | Glyph size 30 |
| 14 | Tab icon size | 22 × 22 @ prototype-transactions.html:277-281 | size 21 @ app/(tabs)/_layout.tsx:64 | spacing | low | Icon size 22 |
| 15 | Sky band gradient direction | 165deg (near-vertical) @ prototype-transactions.html:55 | start {x:0.1,y:0} → end {x:0.9,y:1} (diagonal) @ app/(tabs)/transactions.tsx:190-191 | layout | low | Steeper, nearer-vertical gradient |

Plus 4 smaller differences: trailing separator drawn under the last list row (none in prototype); a search clear "×" icon appears in the app when typing (none in prototype); the sky colour fills the top safe-area strip in the app while the prototype's status bar sits on the page background; the app's FAB shadow is a plain dark 4/8 blur versus the prototype's 8/24 dark + accent-glow 10/28 stack.

**Outside the three axes**
- FAB fill: prototype is a 135deg accent→accent2 gradient @ prototype-transactions.html:136; app is a flat accent fill @ app/(tabs)/transactions.tsx:399.
- Dock "List" icon: prototype draws two columns with cross-bars @ prototype-transactions.html:278; app uses Ionicons "swap-vertical" @ app/(tabs)/_layout.tsx:19.
- Expense amounts: prototype prefixes a true minus "−" @ prototype-transactions.html:303; app's formatter emits an ASCII hyphen @ src/domain/money.ts:86.
