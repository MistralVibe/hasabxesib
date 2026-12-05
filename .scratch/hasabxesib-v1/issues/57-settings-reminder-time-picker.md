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

**Status:** ready-for-agent

- [ ] Choosing "Custom" opens the time sheet; no text field, no clear button and no keyboard appear anywhere under "Daily reminder".
- [ ] The sheet shows two wheels, hours 00 to 23 and minutes 00 to 59, side by side with a ":" between them, opening on the time that is set now.
- [ ] Scrolling a wheel snaps to one value; the value in the centre band is emphasised and the values above and below fade out.
- [ ] Cancel closes the sheet and changes nothing, and the Android back button does the same.
- [ ] OK saves the picked time as "HH:MM" (settings store and reminder rescheduled through the existing path), and the "Custom" chip shows the picked time and stays selected.
- [ ] The preset chips (18:00, 20:00, 21:00) still work as before.
- [ ] The wheels are usable with TalkBack and VoiceOver: each wheel announces its value and can be changed with increment and decrement actions.
- [ ] The wheel picker is one shared component under `src/components/ui/`, and the pure parts (the hour and minute lists, "HH:MM" formatting, the parse of "H:MM"/"HH:MM" that Settings uses today) live in a small tested module under `src/domain/`.
- [ ] All new strings exist in English and Russian; strings that no longer have a use are removed from both.
- [ ] Gates green (`npx tsc --noEmit && npx eslint . && npx jest`; the Android export is run by the user); committed to main, never pushed.
- [ ] Checked on the phone in dark and light theme: open the picker, scroll both wheels, cancel, pick a time and confirm, then read the chip row.
