## Home (tab)
**Verdict:** The app follows Variant A "Dusk" closely in structure: same element order and grouping (sky hero, budget card, Recent and Upcoming lists, floating FAB, floating dock), and most padding, radius and type sizes are copied exactly. The biggest gaps sit in the hero and in type: the small "TMT" unit prefix on the big balance is missing, neither Space Grotesk (display figures) nor Inter (everything else) is loaded, and the spent-this-month column is centre-aligned against the ring instead of bottom-aligned. The dock is less rounded than the prototype and its inactive labels are semi-bold rather than regular. Below the three axes, the whole content area is painted in the sky's top colour instead of the page background.
**Checked:** 42 elements; 22 match; 20 differ.
| # | Element | Prototype | App | Axis | Visibility | Fix direction |
|---|---|---|---|---|---|---|
| 1 | Balance unit prefix | "TMT" 16px/600, 8px right gap, raised 22px @ prototype-home-variants.html:116 | Not rendered; number only via formatAmount @ app/(tabs)/home.tsx:170; src/domain/money.ts:92 | layout | high | Render small currency prefix before figure |
| 2 | Display figures (balance, spent, ring %, card amount) | Space Grotesk @ prototype-home-variants.html:305 | fontFamily not set (system) @ app/(tabs)/home.tsx:372; src/components/ui/BudgetRing.tsx:99 | type | high | Load Space Grotesk 800 for these roles |
| 3 | Hero row: spent column vs ring | align-items flex-end; text column bottom-aligned to ring @ prototype-home-variants.html:121 | alignItems 'center' @ app/(tabs)/home.tsx:375 | layout | medium | alignItems 'flex-end' |
| 4 | "SPENT THIS MONTH" caption top margin | 0 (.hero-cap2) @ prototype-home-variants.html:123 | marginTop 22, reuses heroCaption style @ app/(tabs)/home.tsx:182, :371 | spacing | medium | Drop inherited 22 margin |
| 5 | Body/UI text (greeting, captions, pill, rows, dock labels) | Inter for all variant A text @ prototype-home-variants.html:304 | fontFamily not set anywhere; e.g. greeting @ app/(tabs)/home.tsx:368 | type | medium | Load Inter for all non-display text |
| 6 | Dock inactive labels | font-weight normal; only .on is 700 @ prototype-home-variants.html:166, :170 | fontWeight 600 when unfocused @ app/(tabs)/_layout.tsx:66 | type | medium | Use 400 for inactive labels |
| 7 | Tab dock corner radius | 26px @ prototype-home-variants.html:161 | theme.radii.lg = 22 @ app/(tabs)/_layout.tsx:38; src/theme/tokens.ts:116 | spacing | medium | Dock radius 26 |
| 8 | Hero row top margin | 26px @ prototype-home-variants.html:122 | 22 @ app/(tabs)/home.tsx:375 | spacing | low | marginTop 26 |
| 9 | Hero balance line-height | 1 (52px) @ prototype-home-variants.html:113 | 58 @ app/(tabs)/home.tsx:372 | type | low | lineHeight 52 |
| 10 | Hero balance letter-spacing | -1.5px (type-direction override) @ prototype-home-variants.html:307 | -2 @ app/(tabs)/home.tsx:372 | type | low | letterSpacing -1.5 |
| 11 | Hero balance top margin | 6px @ prototype-home-variants.html:112 | 4 @ app/(tabs)/home.tsx:372 | spacing | low | marginTop 6 |
| 12 | Sky top padding | 16px @ prototype-home-variants.html:91 | 14 @ app/(tabs)/home.tsx:354 | spacing | low | paddingTop 16 |
| 13 | Body horizontal inset (budget card, section headers, lists) | 18px each side @ prototype-home-variants.html:134, :148 | paddingHorizontal 16 @ app/(tabs)/home.tsx:380 | spacing | low | Body padding 18 |
| 14 | Category badge | 38×38 @ prototype-home-variants.html:66 | 36×36, icon 20 @ src/components/ui/CategoryIcon.tsx:16, :6 | layout | low | Badge 38 |
| 15 | FAB size | 58×58 @ prototype-home-variants.html:57 | 56×56 @ app/(tabs)/home.tsx:401 | layout | low | 56 → 58 |
| 16 | FAB offsets | right 18; ≈21px above dock top edge @ prototype-home-variants.html:57, :161 | right 20; 18px above dock top edge @ app/(tabs)/home.tsx:401; app/(tabs)/_layout.tsx:96 | spacing | low | right 18; raise ≈3 |
| 17 | Dock outer margins | 14px top and bottom @ prototype-home-variants.html:161 | 6 top; max(safe-area, 10) bottom (34 on notched iPhones) @ app/(tabs)/_layout.tsx:33, :96 | spacing | low | 14 top; 14 above inset |
| 18 | Dock active pill radius | 18px @ prototype-home-variants.html:167 | theme.radii.md = 14 @ app/(tabs)/_layout.tsx:57; src/theme/tokens.ts:116 | spacing | low | Pill radius 18 |
| 19 | Border width on budget card, lists, dock | 1px solid @ prototype-home-variants.html:135, :152, :162 | StyleSheet.hairlineWidth @ app/(tabs)/home.tsx:392; app/(tabs)/_layout.tsx:100 | spacing | low | borderWidth 1 |
| 20 | Budget ring outer diameter | 98 (r 44, stroke 10) inside 104 box @ prototype-home-variants.html:334 | 104 (tick centres r 47, thickness 10) @ src/components/ui/BudgetRing.tsx:53 | layout | low | Tick radius 44 |
| 21 | Delta pill text size | 12.5px @ prototype-home-variants.html:118 | 12 @ app/(tabs)/home.tsx:374 | type | low | fontSize 12.5 |
| 22 | Greeting letter-spacing | not set (normal) @ prototype-home-variants.html:106 | 0.2 @ app/(tabs)/home.tsx:368 | type | low | letterSpacing 0 |
| 23 | Status bar strip surface | Sits on page bg above the sky's square top @ prototype-home-variants.html:73, :318 | Inset painted skyGradient[0], so sky appears to start at screen top @ app/(tabs)/home.tsx:131; src/components/ui/Screen.tsx:20 | layout | low | Paint inset with c.background |
| 24 | Scroll content bottom padding | 24px after last section @ prototype-home-variants.html:380 | 96 @ app/(tabs)/home.tsx:348 | spacing | low | Reduce toward 24 |
Plus 4 smaller differences: corner curve is continuous in the app vs circular in the prototype on sky, budget card, lists and dock (borderCurve 'continuous'); ring caption has 1px top margin in app only (src/components/ui/BudgetRing.tsx:100); delta pill numerals are tabular in app only (app/(tabs)/home.tsx:374); dock icons are 21 vs 22.

**Outside the three axes**
- Content area below the sky is #181343 in the app because Screen's `background` paints the whole safe area, not just the status-bar strip (app/(tabs)/home.tsx:131; src/components/ui/Screen.tsx:20); prototype page bg is #0B0E1A (prototype-home-variants.html:78). The dock wrap below it is #0A0E17 (app/(tabs)/_layout.tsx:33), leaving a visible seam.
- FAB fill: gradient #818CF8→#C084FC with a white 30px glyph (prototype-home-variants.html:158, :59) vs flat c.accent with a #0A0E17 28px icon (app/(tabs)/home.tsx:331, :340).
- Dark `accent2` is #C084FC in the prototype (prototype-home-variants.html:79) but #7C3AED in the app (src/theme/tokens.ts:99), changing the end of the budget bar fill and ring gradient.
