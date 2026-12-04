# 48: Settings matches its prototype

**What to build:** bring the Settings tab up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/settings.md`. The most visible changes: the export and import buttons show a centered label only, without the leading icon (padding 13 by 18, at least 46 tall); the Language caption gets its 8 gap above the language chips; the toggle matches the prototype (handled with the shared controls); and the band title is in Space Grotesk with all other text in Inter.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** code complete (2026-12-04)

- [x] Every row in the Settings report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [x] The three export and import buttons show a label only and still work
- [x] Existing behavior stays intact (theme control, app lock, daily reminder, language, export and import); touch targets of at least 44, accessibility labels and states are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed — **deferred**: no phone in this wave (user decision, one end-of-phase phone pass); the Android export is run once by the orchestrator after the wave. Type check, lint and tests were run for this ticket (see the commit).

**Open items (for the phone pass and the color wave):**
- Rows 5, 6, 9, 12 and 15 were already delivered by ticket 43 (toggle 52 x 32 with a 24 knob, dock radius 26 and item radius 18, gradient filling the 40 theme segment, regular inactive dock labels); row 12's gradient fill and the dock are worth a look on the phone.
- Row 10: the Settings card, chip, row divider, time field and import separator now have 1px edges, and the dock edge is 1px (`app/(tabs)/_layout.tsx`). The theme segment's own track edge is still a hairline: it belongs to the shared `SegmentedControl` (ticket 43), which exposes no border prop.
- The theme segment track edge, the dark-theme colors and the card/dock shadows listed under "Outside the three axes" are color or shared-control matters and are left to the color wave.
- Default states differ from the static prototype on purpose: a fresh install shows "System" selected and App lock off (app defaults, not a layout gap).
