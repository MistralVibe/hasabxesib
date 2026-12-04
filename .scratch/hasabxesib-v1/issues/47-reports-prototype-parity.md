# 47: Reports matches its prototype

**What to build:** bring the Reports tab up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/reports.md`, with one exception. The changes: the trend card becomes taller and wider as in the prototype, with three gridlines, a fill under the line, point markers as the prototype shows them, and axis labels sitting on their gridlines; the bar chart gets the plot inset of the prototype; the trend chip moves and changes weight; and the band title, the pie center figure and the cashflow values are in Space Grotesk, with all other text in Inter. The exception: the spending chart stays a solid pie. The prototype still draws the thin dashed ring that the solid pie replaced, and the solid pie stays by user decision.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** code complete (2026-12-04). Open items: the phone pass below; one reversible decision (the trend axis labels use the bar chart's bare-figure format, see the commit message); the shared `Card` still draws a hairline border (Reports overrides it to 1px locally, like the other screens).

- [x] Every row in the Reports report is resolved, or is listed in the commit message as an accepted exception with its reason (the solid pie kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [x] The spending chart is still a solid pie with its center figure
- [x] The trend card shows three gridlines, a fill under the line and axis labels on their gridlines; the reports tests are updated to match (`src/domain/__tests__/trendChart.test.ts` covers the box, the gridline values, the points and the area-fill geometry)
- [x] Existing behavior stays intact (month navigation, biggest transactions, chart accessibility summaries in English and Russian); touch targets of at least 44 and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light — **deferred to the end-of-phase phone pass (user decision); nothing in this ticket was checked on a phone.** Gates green (`npx tsc --noEmit && npx eslint . && npx jest`); the Android export is run once by the orchestrator after this wave; committed to main, never pushed.
