# 52: Accounts and transfers matches its prototype

**What to build:** bring the accounts and transfers screen up to its latest prototype for everything inside the screen, row by row as listed in `.scratch/hasabxesib-v1/parity/accounts.md`. The screen stays a full-height screen in which the transfer form replaces the list (user decision), so the rows about the sheet top edge, the grab handle and stacking the form below the list do not change. The changes: the currency symbol in front of the transfer amount is raised as in the prototype; the amount block gets the vertical spacing of the prototype; the date value and the note text match the report; the date field is handled with the shared controls; the conversion hint row is placed as the prototype shows it; and the screen title, the total balance figure and the transfer amount are in Space Grotesk, with all other text in Inter.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** ready-for-agent

- [ ] Every row in the Accounts report is resolved, or is listed in the commit message as an accepted exception with its reason (the full-height screen kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [ ] The transfer form still replaces the list when it opens; the conversion hint is still shown when it is needed
- [ ] Existing behavior stays intact (account list, create and edit account, transfer between accounts, account colors); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype for the list and for the transfer form, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
