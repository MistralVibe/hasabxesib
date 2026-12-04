# 44: Home matches its prototype

**What to build:** bring the Home tab up to its latest prototype (variant A, "Dusk"), row by row as listed in `.scratch/hasabxesib-v1/parity/home.md`. The most visible changes: a small currency symbol in front of the big balance (16, weight 600, an 8 gap, raised as the prototype shows), the spent-this-month column aligned to the bottom next to the budget ring, and every text in its prototype font (the balance, the spent figure, the ring percent and the budget card amount in Space Grotesk, everything else in Inter).

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Home report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The balance shows the small currency symbol; the spent column is bottom-aligned; the hero, sky and dock spacing match the report
- [ ] No element is removed: elements the app shows and the prototype does not stay (user decision)
- [ ] Existing behavior stays intact (count-up balance, month selector, budget ring, recent and upcoming rows, floating action button); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
