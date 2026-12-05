# 57: The reminder time is picked on wheels, not typed

**What to build:** On Settings, under "Daily reminder", the time chips
(18:00, 20:00, 21:00, Custom) stay. Today, choosing "Custom" shows a text
field: it opens the keyboard, it accepts letters, and its clear button sits
below the field instead of inside it (found on the phone by the user,
2026-12-05). After this ticket there is no text field and no keyboard: the
custom time is chosen on a time picker, like the iOS one, with two wheels
side by side, hours (00 to 23) and minutes (00 to 59), in 24-hour time.

Proposed behaviour: tapping "Custom" (or a chip that already shows a custom
time) opens a sheet in the same style as the date field's calendar sheet
(`src/components/ui/DateField.tsx`: a transparent overlay, a sheet on
`c.surfaceElevated` with `theme.radii.xl`, a Space Grotesk title). The sheet
holds the title "Reminder time", the two wheels with a ":" between them, and
Cancel and OK. The wheels open on the time that is set now (the current
reminder time, or 20:00 when it is not a valid time). Scrolling a wheel
snaps it to one value; the value in the centre band is the chosen one and is
emphasised, with a fade above and below the band. Cancel closes the sheet and
changes nothing. OK saves the time as "HH:MM" through the existing
`applyReminderTime` path (settings store and reminder rescheduled), closes
the sheet, and the chip row then shows the picked time on the "Custom" chip
(for example "07:30"), still selected. Tapping that chip reopens the picker.

The wheels are built from Views and a scrolling list only (FlatList or the
installed FlashList with `snapToInterval`): no new dependency, in particular
no datetimepicker, gesture-handler or reanimated (AGENTS.md). The time text
field, its clear button, the "24-hour time, HH:MM" hint and the keyboard
wiring that only served that field are removed.

**Blocked by:** None (can start immediately).

**Status:** done (2026-12-05). The user checked the picker on the phone and reported "57 - time is okay". Remaining item: the Android export was not run (user decision).

- [x] Choosing "Custom" opens the time sheet; no text field, no clear button and no keyboard appear anywhere under "Daily reminder".
- [x] The sheet shows two wheels, hours 00 to 23 and minutes 00 to 59, side by side with a ":" between them, opening on the time that is set now.
- [x] Scrolling a wheel snaps to one value; the value in the centre band is emphasised and the values above and below fade out.
- [x] Cancel closes the sheet and changes nothing, and the Android back button does the same.
- [x] OK saves the picked time as "HH:MM" (settings store and reminder rescheduled through the existing path), and the "Custom" chip shows the picked time and stays selected.
- [x] The preset chips (18:00, 20:00, 21:00) still work as before.
- [x] The wheels are usable with TalkBack and VoiceOver: each wheel announces its value and can be changed with increment and decrement actions.
- [x] The wheel picker is one shared component under `src/components/ui/`, and the pure parts (the hour and minute lists, "HH:MM" formatting, the parse of "H:MM"/"HH:MM" that Settings uses today) live in a small tested module under `src/domain/`.
- [x] All new strings exist in English and Russian; strings that no longer have a use are removed from both.
- [x] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`; the Android export is run by the user); committed to main, never pushed. tsc, eslint and jest passed (21 suites, 186 tests); the Android export was not run (user decision; the user runs it).
- [x] Checked on the phone in dark and light theme: open the picker, scroll both wheels, cancel, pick a time and confirm, then read the chip row. Accepted by the user on 2026-12-05 ("57 - time is okay"). — deferred to the user's manual phone check.

## Outcome

**What was built.** Settings' "Custom" reminder time is now picked on a wheel
sheet instead of typed. `src/components/ui/TimePicker.tsx` holds two pieces:
`WheelColumn`, a vertical snapping FlatList of zero-padded values (40px rows,
`snapToInterval` 40, `decelerationRate="fast"`, no scroll indicator, 80px
padding top and bottom so the first and last value can sit in the centre band,
`getItemLayout`), and `TimePickerSheet`, the Modal that mirrors the calendar
sheet in `DateField.tsx` (transparent overlay on `c.overlay`, a sheet on
`c.surfaceElevated` with `theme.radii.xl` and a 1px `c.border` edge, the title
in `theme.type.display.sheetTitle`, Cancel and OK pills). The centre band is a
`View` behind the lists on `c.accentSoft` (the lists are transparent so it
shows through); each row's text colour and opacity follow its distance from the
centre (`[1, 0.5, 0.22]`), the centred row uses `theme.type.body.rowAmountBold`
in `c.text`, the others `theme.type.body.fieldValue` in `c.textSecondary`.
Tapping a row scrolls it to the centre.

The pure parts moved to `src/domain/timeOfDay.ts` (tested in
`src/domain/__tests__/timeOfDay.test.ts`, 16 tests): `HOURS` (00..23),
`MINUTES` (00..59), `formatTime(hour, minute)` → "HH:MM" (null for an out-of-
range part), `parseTime("H:MM"|"HH:MM")` (the function Settings had privately,
same semantics), `wheelIndex(offset, itemHeight, count)` (the centred value's
index, rounded to the nearest row and clamped into the list) and
`wheelOffset(index, itemHeight)`.

Settings: the "Custom" chip (and a chip that already shows a custom time)
opens the sheet; it opens on `settings.reminderTime` when it parses, else on
20:00. Cancel and the Android back button (`Modal onRequestClose`) close it
without changes. OK calls the existing `applyReminderTime("HH:MM")` (settings
store + reminder rescheduled) and closes the sheet. The custom chip's label is
the stored time when it is a valid non-preset time (e.g. "07:30"), else
"Custom"/"Другое"; it stays selected. The text field, its clear button, the
"24-hour time, HH:MM" hint, the `timeDraft` state, `changeCustomTime`, the
`scrollRef`, the `useKeepFocusedInputAboveKeyboard` call and its import are
removed. Preset chips are unchanged.

**Files changed.** `app/(tabs)/settings.tsx`, `src/components/ui/TimePicker.tsx`
(new), `src/domain/timeOfDay.ts` (new), `src/domain/__tests__/timeOfDay.test.ts`
(new), `src/i18n/en.ts`, `src/i18n/ru.ts`, this file.

**Strings.** Added `common.ok` (OK / ОК), `settings.reminderTimePickerTitle`
(Reminder time / Время напоминания), `settings.reminderHours` (Hours / Часы)
and `settings.reminderMinutes` (Minutes / Минуты) in both dictionaries.
Removed `settings.reminderTimeHint` from both. `settings.reminderTimeCustom`
stays: it is the chip's label when no custom time is set. `common.clear`
stays: the transactions search uses it.

**Decisions made without the user.**
- FlatList, not FlashList: the installed FlashList v2 recycles rows and adds
  nothing for 24 and 60 fixed-height rows; plain FlatList with `getItemLayout`
  keeps the offset maths in the domain module exact.
- The sheet's body is mounted only while the Modal is visible, so each opening
  initialises its wheels from the stored time through `useState` (no reset
  effect; eslint's `set-state-in-effect` rule forbids the effect form).
- The list positions itself with a non-animated `scrollToOffset` in its
  `onLayout`, not `initialScrollIndex`: `initialScrollIndex` combined with
  content padding can land a row off on the first frame.
- Each wheel is one screen-reader control (`accessibilityRole="adjustable"`,
  label "Hours, 07", `increment`/`decrement` actions that step by one and
  scroll, `accessibilityLiveRegion="polite"`); the list and its rows are hidden
  from screen readers (`accessibilityElementsHidden` +
  `importantForAccessibility="no-hide-descendants"`, the pattern
  `onboarding.tsx` already uses), so TalkBack and VoiceOver get two adjustable
  controls instead of 84 row buttons. `accessibilityValue` is not set: "n of
  24" misreads a wheel; the label carries the value.
- The selection is read on both `onMomentumScrollEnd` and `onScrollEndDrag`
  (a drag that stops without momentum fires only the second). A fling also
  fires `onScrollEndDrag` at release with an intermediate offset; the
  momentum-end event then reads the resting value. If OK is tapped in the
  few frames between the two, the intermediate value would be saved — nothing
  is committed until OK, so this is only that one narrow case.

**What jest cannot cover.** The snapping and scrolling of the wheels
(`snapToInterval`, `decelerationRate`, the content offset read from the native
scroll events, `scrollToOffset` on tap and on layout), the sheet's layout and
colours (the centre band behind the lists, the fade, the Modal on Android
and iOS), the Android back button, and the screen-reader behaviour (the
adjustable role, the increment/decrement actions, the live region). jest
covers the pure module only.

**Left open.** The phone check below, and the Android export (run by the user).

**Phone check (dark and light theme).**
1. Settings → Reminders: turn "Daily reminder" on. The chip row shows 18:00,
   20:00, 21:00 and "Custom" (or "Другое"); no text field, no clear button.
2. Tap "Custom": the sheet opens on 20:00 with two wheels and a ":" between
   them; the centred values sit on a tinted band and the rows above and below
   are fainter. No keyboard appears.
3. Flick the hour wheel up and down: it stops on one value, which is
   emphasised. Drag the minute wheel slowly and let go without a fling: it
   snaps too. Tap a row two steps away: it scrolls to the centre.
4. Tap Cancel: the sheet closes; the chip row is unchanged.
5. Open the sheet again: it opens on the stored time (20:00), not on what was
   scrolled before Cancel.
6. Pick 07:30 and tap OK: the sheet closes, the fourth chip reads "07:30" and
   is selected, the 20:00 chip is not.
7. Tap "07:30": the sheet opens on 07:30. Press the Android back button: the
   sheet closes and the chip still reads "07:30".
8. Tap 21:00: it becomes the selected chip and the fourth chip reads "Custom"
   again.
9. With TalkBack on: focus each wheel; it reads "Hours, 07" (or the current
   value) and the volume keys / swipe up and down change it by one, announcing
   the new value. OK and Cancel read as buttons.
10. Switch the language to Russian and repeat steps 1-2: the title reads
    "Время напоминания", the buttons "Отмена" and "ОК".

**Review follow-up (2026-12-05).** Three findings fixed in `TimePicker.tsx` and
`settings.tsx` only. (1) OK pressed while a fling was still settling saved the
release-point value: the sheet now asks each wheel for the value under its
centre band at OK time (`WheelHandle.currentIndex()` through a ref) instead of
the committed state. The wheel keeps its latest content offset from `onScroll`
and snaps it to the nearest row (`wheelIndex`, the already-tested pure part:
"rounds an offset that is a pixel or two off the snap point"); a scroll the
wheel started itself (a tapped row, an increment/decrement) reports its target
instead, because mid-animation the offset would still read as the previous
value. The commit path (only on `onMomentumScrollEnd` / `onScrollEndDrag`) is
unchanged. (2) Each wheel sets `accessibilityValue={{ now: index, min: 0, max:
count - 1 }}` next to its label (the index is the label's numeric value, so
"07" is 7); the live region stays. (3) A legacy stored time written as "7:30"
by the old text field now shows on the chip as "07:30" (`formatTime(parseTime(v))`).
jest still covers the pure module only: which source the sheet reads at OK is
component logic that needs the native scroll events, so it is part of the
phone check (step 3, then tap OK while a wheel is still moving).

**Follow-up (user decision, 2026-12-05):** a picked time shown as the chip's
own label ("13:00") read like a fourth preset, and the word "Custom" vanished.
The chip now reads "Custom · 13:00" (Russian "Другое · 13:00") while a custom
time is set, and "Custom" when none is; it stays selected while the custom
time is active and tapping it reopens the picker.
