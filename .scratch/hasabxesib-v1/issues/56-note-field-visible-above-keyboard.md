# 56: A focused note field stays visible above the keyboard

**What to build:** In the new transaction screen, tapping the note field opens
the keyboard, and the keyboard covers the field. While typing, the user cannot
see what they type and must scroll down by hand to find the field. After this
ticket, the note field moves above the keyboard by itself when it gets focus,
on the transaction, recurring and transfer forms (the three forms that have a
note field).

Cause: the forms add space under the keyboard (`useKeyboardInset`), so the
field can be scrolled into view, but nothing scrolls there when the field gets
focus. Found on the phone during the Phase 6 device pass (2026-12-05).

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Tapping the note field on the transaction screen brings the field above the open keyboard without a manual scroll.
- [ ] The same on the new recurring rule form and on the transfer form.
- [ ] The typed text is visible while typing.
- [ ] When the keyboard closes, the form returns to its normal position; the Save and Cancel buttons are reachable.
- [ ] The other fields (amount, date) are not pushed off the screen when the note field gets focus.
- [ ] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed.
- [ ] Checked on the phone, with the keyboard open and closed, on all three forms.
