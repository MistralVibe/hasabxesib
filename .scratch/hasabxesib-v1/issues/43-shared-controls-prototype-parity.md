# 43: Shared controls match the prototypes

**What to build:** bring the six shared controls up to the prototypes, with the values quoted for each in the parity reports. Segmented control: 46 tall, a 4 gap between segments, the leading glyphs the prototypes show, and 15 labels. Date field: radius 18, padding 16, at least 54 tall, a 15 value text, and the "Date" label placed the way each prototype shows it. Toggle: 52 by 32 with a 1 border and a 24 knob. Floating tab dock: radius 26, 22 icons, regular-weight labels on inactive tabs, and the outer margins of the reports. Floating action button on Home and Transactions: 58, 18 from the right edge, lifted above the dock, with a 30 glyph. Category chip icons: a bare 16 icon, without the tinted 36 badge. The theme control on the Settings screen is a local copy of the segmented control and is brought in line with the shared one.

**Blocked by:** 42 (Fonts and design tokens), because the label sizes and weights come from the type tokens.

**Status:** ready-for-agent

- [ ] Each control matches the values quoted for it in the parity reports (transaction, recurring and accounts reports for the segmented control, the date field and the chip icons; Settings report for the toggle; every tab report for the dock; Home and Transactions reports for the floating action button)
- [ ] Every control keeps a touch target of at least 44 and its accessibility role, label and state
- [ ] The screens that use the controls keep working; no new native dependency (ADR-0005)
- [ ] Device screenshots of each control on a screen that uses it, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
