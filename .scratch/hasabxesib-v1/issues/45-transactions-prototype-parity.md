# 45: Transactions matches its prototype

**What to build:** bring the Transactions tab up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/transactions.md`. The changes: the category badge and the empty-state icon as the prototype shows them, no trailing separator under the last list row, the title and the month chip in their prototype fonts, and the sky band and dock spacing of the report. Two elements the prototype does not show stay as they are (user decision): the "Filters" disclosure row and the Reset button under the no-results card. The clear button in the search field also stays.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Transactions report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The "Filters" row, the Reset button and the search clear button are still present and working
- [ ] Existing behavior stays intact (search, type and month chips, Filters disclosure, date headers, filtered-empty reset); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
