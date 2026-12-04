# 50: Transaction screen matches its prototype

**What to build:** bring the new and edit transaction screen up to its latest prototype, row by row as listed in `.scratch/hasabxesib-v1/parity/transaction-modal.md`. The screen stays a full-height screen (user decision), so only rows inside the screen change: the note field gets its leading icon; the amount figure gets the line box and tracking of the prototype; the segmented control and the date field are handled with the shared controls; the actions block and the Cancel label match the report; and the title and the amount figure are in Space Grotesk, with all other text in Inter. Two elements the prototype does not show stay as they are (user decision): the conversion hint and the Delete button in edit mode.

**Blocked by:** 42 (Fonts and design tokens), 43 (Shared controls match the prototypes).

**Status:** code complete (2026-12-04). Open: the device pass below. Row 19 (custom caret) is an accepted exception (static-page artifact: the app's amount is a real TextInput with its own cursor); the segment-track and date-field borders of row 20 stay hairline in the shared controls that ticket 43 owns.

- [x] Every row in the Transaction report is resolved, or is listed in the commit message as an accepted exception with its reason (kept by user decision, an artifact of the static prototype page, or a pure color difference left to the color wave)
- [x] The conversion hint and the Delete button are still present and working
- [x] Existing behavior stays intact (expense and income segments, amount entry, category and account chips, date field, save and cancel, inline validation errors, keyboard insets); touch targets of at least 44, accessibility labels and tabular amounts are preserved; no new native dependency (ADR-0005)
- [ ] Device screenshots next to the prototype for new and for edit, in dark and light; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed — **deferred to the end-of-phase phone pass (user decision; no phone attached)**
