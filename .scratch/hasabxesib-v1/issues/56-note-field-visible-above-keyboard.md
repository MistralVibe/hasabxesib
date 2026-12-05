# 56: A focused input stays visible above the keyboard

**What to build:** A text input that gets focus moves above the open keyboard by
itself, on every screen that has one, moving its form by the minimum needed: an
input that is already clear of the keyboard moves nothing, and the form never
jumps to its bottom. The typed text stays visible while typing; when the keyboard
closes the form returns to its normal position and Save and Cancel stay reachable;
the other fields (amount, date) are not pushed off the screen. One shared mechanism
covers all of them: the transaction form (amount, note), the recurring rule form
(amount, note), the Accounts screen (account name and opening balance, transfer
amount and note), the Budgets editor (cap amount), Settings (custom reminder
time), Onboarding step 2 (budget caps) and the Transactions search. It must hold
in both situations: the keyboard is closed when the input gets focus (the scroll
happens once the keyboard is up), and the keyboard is already open because focus
moved from another input (no keyboard event fires then).

User decision, 2026-12-05: all inputs, not only the note field. The ticket
started as "the note field in the new transaction form is covered by the
keyboard" (found on the phone during the Phase 6 device pass) and was widened by
the user to every text input.

Cause: the forms add space under the keyboard (`useKeyboardInset`), so an input
can be scrolled into view, but nothing scrolls there when it gets focus.

**Blocked by:** None.

**Status:** code complete (2026-12-05). Open items: the phone check below (Android,
keyboard open and closed, every screen listed above); the Android export, run by
the user. Not wired, with reason: the Onboarding step-1 currency search (it sits
in the fixed header above the currency list, outside any scroll container; under
Android resize the list takes the window's shrink, so the field keeps its place,
and on iOS it sits above the keyboard on every phone size).

- [x] Tapping a text input on the transaction screen (amount, note) brings it above the open keyboard without a manual scroll, moving the form by the minimum needed; an input already clear of the keyboard moves nothing.
- [x] The same on the recurring rule form (amount, note) and on the Accounts screen (account name and opening balance; transfer amount and note).
- [x] The same on the Budgets editor (cap amount), Settings (custom reminder time), Onboarding step 2 (budget caps) and the Transactions search.
- [x] Moving from one input to another while the keyboard is already open (amount to note) keeps the newly focused input above the keyboard, with no keyboard event.
- [x] The typed text is visible while typing.
- [x] When the keyboard closes, the form returns to its normal position; the Save and Cancel buttons are reachable.
- [x] The other fields (amount, date) are not pushed off the screen when an input gets focus; the form never jumps to its bottom.
- [x] The existing bottom padding under the keyboard, ticket 50's Save/Cancel placement when the form fits and `keyboardShouldPersistTaps="handled"` keep working.
- [x] Gates green (`npx tsc --noEmit`, `npx eslint .`, `npx jest`: 20 suites, 165 tests). The Android export was not run (user decision; the user runs it); committed to main, never pushed.
- [ ] Checked on the phone, with the keyboard open and closed, on every screen listed above — deferred to the user's manual phone check.

## Outcome

**What was built.** One hook, `useKeepFocusedInputAboveKeyboard(scrollRef)` in
`src/hooks/useKeepFocusedInputAboveKeyboard.ts`, returns a focus handler that
every `TextInput` in the scroll container passes to `onFocus`. The hook finds the
focused input through `TextInput.State.currentlyFocusedInput()`, so no field refs
are threaded through the screens. It measures the input and the scroll container
in window coordinates and the input inside the scroll content, and scrolls by the
minimum that puts the input's bottom edge 8 points above the limit. The limit is
the lower of the keyboard's top and the container's visible bottom: under Android
`resize` the window has already shrunk to the keyboard, so the container's bottom
is the limit; on iOS the keyboard overlays the container and its
`useKeyboardInset` padding leaves room to scroll, so the keyboard's top is the
limit. Two triggers: the keyboard showing or changing its frame (measured 50 ms
after the event, as `useKeyboardInset` does; on iOS the event is
`keyboardDidChangeFrame`, after the keyboard has finished moving, so the padding
is already laid out), and the focus handler for a move between inputs while the
keyboard is open, which falls back to `Keyboard.metrics()` when the screen
mounted under an already open keyboard. The timer and the listeners are cleared
on unmount, and a measure that lands after unmount does not scroll.

The offset maths is the pure function `scrollOffsetAboveKeyboard`, unit-tested
in `src/hooks/__tests__/useKeepFocusedInputAboveKeyboard.test.ts`: no scroll when
the input is clear (also when clear by exactly the gap), the minimum scroll
landing exactly the gap above the keyboard, a partly covered input moving only
by the covered part plus the gap, the container's visible bottom being the limit
under Android resize when the event reports a lower top, and never scrolling
above the content's top. `useFlashListScrollRef(listRef)` gives the hook the
native scroll view a FlashList renders.

`Screen` takes an optional `scrollRef` prop (default undefined) so a screen can
scroll the ScrollView `Screen` owns.

**Files changed:** `src/hooks/useKeepFocusedInputAboveKeyboard.ts` (new) and
its test (new); `src/components/ui/Screen.tsx` (optional `scrollRef`);
`app/transaction.tsx` (amount, note); `app/recurring.tsx` (amount, note;
`RuleForm` receives the focus handler as `onInputFocus`); `app/accounts.tsx`
(name, opening balance, transfer amount, transfer note);
`app/(tabs)/budgets.tsx` (cap amount; keyboard bottom padding added);
`app/(tabs)/settings.tsx` (custom reminder time); `app/onboarding.tsx` (step-2
budget caps, with keyboard bottom padding on the list); `app/(tabs)/transactions.tsx`
(search). `useKeyboardInset.ts` is unchanged.

**Decisions made without the user:**

- Budgets and Onboarding step 2 had no bottom padding under the keyboard, so on
  iOS (keyboard overlay) an input near the end of the content could not scroll
  far enough; both now pad their scroll container by `useKeyboardInset`, like
  the three forms. Under Android resize the inset is 0, so nothing changes there.
  Settings and Transactions were left without padding: the content below their
  input is long enough to scroll the input clear on iOS.
- The iOS trigger is `keyboardDidChangeFrame` (after the keyboard animation),
  not the `keyboardWillChangeFrame` that `useKeyboardInset` uses, so the padding
  is laid out before the scroll runs; a frame at or below the window bottom (the
  keyboard leaving) is ignored.
- The gap above the keyboard is 8 points (`INPUT_KEYBOARD_GAP`).
- RN's `scrollResponderScrollNativeHandleToKeyboard` was not used: it assumes a
  full-screen scroll view, always scrolls even when the input is visible, and
  on Android can run before the keyboard metrics exist.
- The hook registers its own keyboard listeners rather than sharing those of
  `useKeyboardInset`, which stays untouched: the two hooks need different events
  on iOS and the duplicated part is only the event choice and the settle delay.
- When the keyboard closes nothing scrolls back by itself: the padding returns
  to normal and the native scroll view clamps the offset, which is how the forms
  behaved before this ticket.

**What jest cannot cover:** the native measuring (`measureInWindow`,
`measureLayout` against the ScrollView's content container), `scrollTo`, the
keyboard events on both platforms and their timing (Android's window resize
after `keyboardDidShow`, iOS's frame events), and the `TextInput.State` lookup
of the focused input. Only the offset maths is unit-tested.

**Phone check (Android, dark and light theme not needed for this):**

1. Transactions, new: tap the note field: the form scrolls just enough to show
   the field above the keyboard; type: the text is visible. Tap the amount
   field: nothing moves (it is already clear). Tap the note field again: it
   comes back up. Close the keyboard: the form returns to normal; Save and
   Cancel are reachable.
2. Transactions, edit an existing one: same as 1 with the amount field focused
   by hand first.
3. Recurring, new rule and edit: amount, then note, then amount again.
4. Accounts: add an account (name, then opening balance); transfer (amount, then
   note).
5. Budgets: open a budget's editor from the chips at the bottom of the screen:
   the cap field stays above the keyboard; Save and Cancel reachable after
   closing the keyboard.
6. Settings: turn the daily reminder on, choose "Custom" time, tap the time
   field.
7. Onboarding (fresh install or after resetting): step 2, tap a budget cap in
   the lower rows of the list.
8. Transactions list: tap the search field: the list does not move.
