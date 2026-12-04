# 46: Budgets matches its prototype

**What to build:** bring the Budgets tab up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/budgets.md`. The most visible changes: the budget list comes first and the "New budget" category chips come last; the summary card sits 18 below the dusk band instead of overlapping it; the dusk band gets the bottom corner radius and bottom padding of the prototype; and the title, the summary figure with its "of" qualifier and the percent label are in Space Grotesk, with all other text in Inter. Two elements the prototype does not show stay as they are (user decision): the budget editor (amount input with Cancel, Save and Delete) and the list of spending without a budget.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Budgets report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The budget list is shown before the "New budget" chips; the summary card no longer overlaps the dusk band
- [ ] The budget editor and the list of spending without a budget are still present and working
- [ ] Existing behavior stays intact (budget create, edit and delete, status colors, notifications); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
