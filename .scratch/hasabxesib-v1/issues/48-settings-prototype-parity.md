# 48: Settings matches its prototype

**What to build:** bring the Settings tab up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/settings.md`. The most visible changes: the export and import buttons show a centered label only, without the leading icon (padding 13 by 18, at least 46 tall); the Language caption gets its 8 gap above the language chips; the toggle matches the prototype (handled with the shared controls); and the band title is in Space Grotesk with all other text in Inter.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Settings report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The three export and import buttons show a label only and still work
- [ ] Existing behavior stays intact (theme control, app lock, daily reminder, language, export and import); touch targets of at least 44, accessibility labels and states are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
