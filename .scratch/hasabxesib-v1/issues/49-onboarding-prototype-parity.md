# 49: Onboarding matches its prototype

**What to build:** bring both onboarding steps up to the latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/onboarding.md`. The most visible changes: on step 1 the currency list is split into two groups with the headings "Popular" and "All currencies", each heading at 13 and weight 700, and the search field gets its magnifier icon; both headings are in Space Grotesk at weight 700; the budget cap amounts are in Space Grotesk; and all other text is in Inter. The two new headings are user-facing text and get entries in both dictionaries.

**Blocked by:** 42 (Fonts and design tokens).

**Status:** ready-for-agent

- [ ] Every row in the Onboarding report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] Step 1 shows the "Popular" and "All currencies" groups with headings in English and in Russian; every currency is still reachable and selectable
- [ ] Existing behavior stays intact (currency search, budget caps, step indicator, Back on step 2); touch targets of at least 44, accessibility labels and tabular amounts are preserved; the expo-router rules in AGENTS.md are followed; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype for both steps, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
