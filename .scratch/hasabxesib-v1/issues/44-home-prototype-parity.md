# 44: Home matches its prototype

**What to build:** bring the Home tab up to its latest prototype (variant A, "Dusk"), row by row as listed in `.scratch/hasabxesib-v1/parity/home.md`. The most visible changes: a small currency symbol in front of the big balance (16, weight 600, an 8 gap, raised as the prototype shows), the spent-this-month column aligned to the bottom next to the budget ring, and every text in its prototype font (the balance, the spent figure, the ring percent and the budget card amount in Space Grotesk, everything else in Inter).

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** code complete (2026-12-04)

- [x] Every row in the Home report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [x] The balance shows the small currency symbol; the spent column is bottom-aligned; the hero, sky and dock spacing match the report (dock spacing itself was set by ticket 43; the status-bar strip now sits on the page background)
- [x] No element is removed: elements the app shows and the prototype does not stays (user decision)
- [x] Existing behavior stays intact (count-up balance, month selector, budget ring, recent and upcoming rows, floating action button); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed — **deferred to the end-of-phase phone pass** (no phone in this wave; the Android export is run once by the orchestrator after the wave)

Open items:
- Rows kept, with their reason (also in the commit message): display weight 700 instead of the prototype's 800 (user decision, tokens of ticket 42); dock rows 6, 7, 17, 18 and the floating button rows 15, 16 (ticket 43); the dock's 1px edge (row 19, dock part) was already changed to 1 in `app/(tabs)/_layout.tsx` by another ticket of this wave and is not in this commit; the FAB fill/glyph colour and dark `accent2` (colour wave); `borderCurve: 'continuous'` (AGENTS.md convention); tabular figures in the delta chip (ticket 42 token).
- Row 24 is 89, not 24: the floating button covers the bottom 65 of the scroll area, so the content keeps 24 plus the button's extent (24 + 58 + 7).
- The currency code before the balance uses the `rowTitleLg` role (Inter 16 / 600, the prototype's `.cur` values) because the display family is only loaded at 700 and `src/theme/tokens.ts` was being edited by another implementer; a dedicated `heroCurrency` role is a follow-up if wanted.
- Phone pass: the raised position of the "TMT" prefix (`HERO_CURRENCY_RAISE`, derived from font metrics, may need a point or two on Android); the 52-line hero figure's ascenders/descenders not clipped on Android.
