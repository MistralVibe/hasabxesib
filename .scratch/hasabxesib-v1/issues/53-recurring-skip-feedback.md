# 53: Skipping a queued recurring payment gives feedback and can be undone

**What to build:** On the Recurring screen, a rule's upcoming dates are listed
with a "Skip" link on each. Today, tapping "Skip" removes the date from the
list at once. The user cannot see what happened and cannot undo it (found on
the phone during the Phase 6 device pass, 2026-12-05). After this ticket, the
user sees that the date was skipped, by name, and can undo it.

Proposed behaviour (a decision for the user; the app has no toast system):
the skipped date stays in the upcoming list, marked "Skipped" in the secondary
text colour, with an "Undo" link next to it. Undo removes the date from the
rule's skipped dates, so it is due again. The rule's "Next" line keeps showing
the next date that is not skipped.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Tapping "Skip" leaves a visible result on the screen that names the skipped date.
- [ ] The user can undo a skip from the same screen, and the date is due again.
- [ ] The rule's next-due line shows the first date that is not skipped.
- [ ] The new strings exist in English and Russian.
- [ ] Skipping still works as before for the auto-post logic (no change to `src/domain/recurring.ts` behaviour).
- [ ] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed.
- [ ] Checked on the phone: skip, see the result, undo.
