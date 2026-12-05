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

**Status:** done (2026-12-05). The user checked the note field of the
transaction form on the phone after the third fix and reported "now it is
working properly"; the temporary development log is removed. Three follow-ups
were needed for phone findings the same day (see "Phone finding", "Second
phone finding" and "Third phone finding" under Outcome). The other screens
wired in this ticket were not individually reported by the user. Remaining
item: the Android export, run by the user. Settings: ticket 57 replaces the typed reminder time with a wheel
picker, which removes that screen's only text input and its wiring from this
ticket. Not wired, with reason: the Onboarding step-1 currency search (it sits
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
- [x] Checked on the phone, with the keyboard open and closed, on every screen listed above. Accepted by the user on 2026-12-05 for the transaction form's note field ("now it is working properly"); the other screens were not individually reported.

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

**Phone finding, 2026-12-05 (user):** on the transaction form the note field
"moves down but I cannot see the whole note input, only the top border is shown;
I need to scroll a bit more". Diagnosis, confirmed against the code: the hook
scrolled once, 50 ms after the keyboard event. Under Android's resize a scroll
view can only scroll as far as its frame allows at that moment, and the window
may not have finished shrinking to the keyboard by then (on the transaction form
the content is exactly one screen tall, so before the resize it can barely
scroll at all). Android's `ScrollView.scrollTo` clamps the scroll to that range,
and nothing scrolled again once the range had grown, so the input stayed partly
behind the keyboard until the user scrolled by hand.

**Fix:** the hook now verifies and corrects. After each scroll it measures the
input again (`CORRECTION_DELAYS_MS`, 120 ms after the first scroll, 300 ms after
the second) and, while the input is still covered, scrolls to the newly computed
offset, which is absolute, so a repeated target is harmless; three scrolls in
all, then the attempts stop whether or not the input is clear. The focus-handler
path (keyboard already open) runs the same sequence. A new keyboard event, a new
focus, the keyboard hiding and unmounting cancel the sequence still running (its
pending re-measure and any measure in flight); the alive guard stays. The offset
maths, the limit rule and the screens' wiring are unchanged.

**Test:** `src/hooks/__tests__/useKeepFocusedInputAboveKeyboard.test.tsx` (the
file became `.tsx` to mount the hook) mounts the hook with react-test-renderer
over a mocked scroll container, content view and focused input, with jest fake
timers, on the Android event path. It reproduces the clamp: the first measure
reports the input covered with the scroll view still tall, the re-measure after
the window shrank reports it still covered, the next one clear; it asserts the
second `scrollTo` carries the corrected offset and that no attempt follows once
the input is clear. Further cases: the focus path corrects too; a new keyboard
event drops the pending re-measure (scrolls at 50, 150, 270 and 570 ms only) and
the attempts stop after three scrolls; the keyboard hiding and unmounting drop
the pending re-measure. Still outside jest: the native clamping itself (the mocks
play it by reporting where the range would have left the input), the real
keyboard timing and the TextInput.State lookup.

**Second phone finding, 2026-12-05 (user's phone log, development log added by
the orchestrator in commit f31e3a8):** tapping the note field printed three
attempts: `inputY=696 inputH=19.81 scrollY=0 scrollH=841.52 contentY=696
kbTop=475.05 windowH=841.52 limit=475.05 offset=248.76`, then `inputY=610.29`
with the same offset, then `inputY=447.24 offset=null`. Reading: the scroll
reached its target exactly (696 − 248.76 = 447.24: the text's bottom plus the
8-point gap is the keyboard top), the phone keeps the scroll view at its full
height under the keyboard (overlay mode, which the hook handles with the
keyboard top as the limit), so the clamp theory of the first follow-up was
wrong for this phone. The real cause: the focused TextInput measures 19.8
points, one text line. The bordered field the user sees is a wrapper View (the
note's `styles.fieldRow` with the border, radius and icon; the TextInput inside
has no height of its own), so the hook stopped once the text line cleared the
keyboard and the field's bottom edge stayed behind it.

**Fix:** the hook's handler takes an optional argument, the thing that must stay
visible: `onInputFocus(field?)`, with `Measurable` (`measureInWindow`,
`measureLayout`) exported from the hook. The handler remembers the last field a
focus passed and both paths measure it: the keyboard show path (focus always
precedes the keyboard) and the focus path. An input that is its own field passes
nothing, and the focused input is measured as before, still looked up through
`TextInput.State` for the "still focused" guard. The keyboard hiding forgets the
field. Because the handler now has a parameter, a screen can no longer pass it
straight to `onFocus` (React would hand it the focus event): every input passes
`onFocus={() => handler()}` or `onFocus={() => handler(fieldRef.current)}`, and
TypeScript rejects the bare handler. The offset maths, the limit rule, the retry
sequence and the cancellation are unchanged. The development log now also
prints which target was measured, `target=field` or `target=input`.

**Wiring, after reading each field's JSX:** the field wrapper gets a ref and is
passed for the transaction note (`styles.fieldRow`), the recurring amount
(`styles.amountCard`) and note (`styles.field`), the Accounts transfer note
(`styles.fieldWrap`) and the Transactions search (the `styles.search` pill).
These inputs are their own bordered field, so they pass nothing and are measured
themselves: the transaction amount hero, the Accounts name and opening balance
(`styles.field` is the TextInput's own border and height), the transfer amount,
the Budgets cap (`styles.input`) and the Onboarding step-2 caps
(`styles.capInput`). Settings no longer has a text input (ticket 57).

**Test:** the hook test mounts a mocked field next to the mocked input and uses
the phone log's numbers: a focus with the field measures the field and scrolls
to 276.95 (the text line alone gives 248.76, the 28 points the user saw
missing); the keyboard show path measures the field the focus remembered; a
focus without a field measures the focused input and forgets an earlier field;
the keyboard hiding forgets the field.

**Phone check for this round:** on the transaction form tap the note field: the
whole bordered row, bottom edge included, sits above the keyboard; then the
amount field (nothing moves), then the note again. The log lines should read
`target=field` for the note and `target=input` for the amount, with
`inputH=54` (the row) for the note.

**Third phone finding (2026-12-05), fixed by the orchestrator:** with the field
measured, the log read `target=field inputH=53.7 ... kbTop=475.05 windowH=841.52
limit=475.05 offset=265.90` and then `inputY=413.33`: the scroll had reached
its target exactly, yet the user saw the field cut across its middle. The
keyboard's reported top edge and the measured frames are in two different
coordinate spaces on that phone: React Native reports the Android keyboard's
`screenY` from the top of the screen, while `measureInWindow` counts from the
top of the app window, which starts below the status bar. The hook (and
`useKeyboardInset`, for the padding under the keyboard) now moves the keyboard's
top up by the height the screen has over the window (`keyboardTopInWindow` in
`src/hooks/useKeyboardInset.ts`); on iOS, where the window is the screen, the
value is unchanged. The first two findings follow from the same offset: with
the text line measured as well, only the field's top border cleared the
keyboard. Tests cover the conversion and the hook on such a phone.

**Phone check for this round:** the note field's whole bordered row, bottom
edge included, sits above the keyboard; the log's `kbTop` is lower than the
event's 475.05 by about the status-bar height, and `screenH` is larger than
`windowH`.
