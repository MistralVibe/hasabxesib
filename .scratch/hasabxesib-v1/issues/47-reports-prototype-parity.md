# 47: Reports matches its prototype

**What to build:** bring the Reports tab up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/reports.md`, with one exception. The changes: the trend card becomes taller and wider as in the prototype, with three gridlines, a fill under the line, point markers as the prototype shows them, and axis labels sitting on their gridlines; the bar chart gets the plot inset of the prototype; the trend chip moves and changes weight; and the band title, the pie center figure and the cashflow values are in Space Grotesk, with all other text in Inter. The exception: the spending chart stays a solid pie. The prototype still draws the thin dashed ring that the solid pie replaced, and the solid pie stays by user decision.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Reports report is resolved, or is listed in the commit message as an accepted exception with its reason (the solid pie kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The spending chart is still a solid pie with its center figure
- [ ] The trend card shows three gridlines, a fill under the line and axis labels on their gridlines; the reports tests are updated to match
- [ ] Existing behavior stays intact (month navigation, biggest transactions, chart accessibility summaries in English and Russian); touch targets of at least 44 and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
