# 51: Recurring matches its prototype

**What to build:** bring the recurring rules screen up to its latest prototype for everything inside the screen, row by row as listed in `.scratch/hasabxesib-v1/parity/recurring.md`. The screen stays a full-height screen in which the form replaces the list (user decision), so the rows about sheet chrome and about stacking the form below the list do not change. The changes: category chips with a bare icon and the chip height of the prototype; the smaller gaps above the form labels; the label case, the start-date field, the note field icon, height and padding, the amount figure (Space Grotesk, with the tracking, line-height and tabular numerals of the prototype), the segmented control and date field handled with the shared controls, and all other text in Inter. Two elements the prototype does not show stay as they are (user decision): the "Rules" section row and the Close button.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Recurring report is resolved, or is listed in the commit message as an accepted exception with its reason (the full-height screen kept by user decision, an element kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The form still replaces the list when it opens; the "Rules" section row and the Close button are still present and working
- [ ] Existing behavior stays intact (rule create, edit and delete, upcoming queue, skip, auto-post); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype for the list and for the form, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
