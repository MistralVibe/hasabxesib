# 09: The splash screen shows the mark and a phrase

**What to build:** When the app opens, the splash screen shows the icon's mark
on the Dusk navy and, a moment later, a short phrase at the bottom of the
screen in the app's language. The phrase is the user's idea that every small
sum matters on the way to wealth. The splash hands over to the app once the
app's fonts are ready and the phrase has had time to be read.

The behaviour, decided with the user (the icon) and by the orchestrator (the
timing, which the user can change):

- **The splash view.** The root layout renders a splash view from its first
  frame: the Dusk navy background (the icon's navy, `#0F172A`), the splash
  image of ticket 07 drawn as a square the width of the screen, centred (the
  image carries the mark at 20 percent of its width, so the mark appears at
  the same size as the native splash screen shows it), and the phrase. The
  native splash screen is hidden as soon as that first frame is on screen
  (the existing hold at module scope stays; the hide moves to an effect of
  the splash view that runs after its first render), so there is no frame of
  another colour between the two.
- **The phrase.** It is hidden until the app's fonts are loaded, then appears
  with a short fade (about 200 ms, with the core animated API; no animation
  library). It is centred horizontally and sits above the bottom safe area
  with a margin of about a tenth of the screen's height. It uses a display
  text role of about 15 to 17 points from the type tokens (Space Grotesk, the
  app's display face), in a theme colour that reads on the navy (the dark
  theme's secondary text colour or its accent; no new colour literal if a
  token exists), and it fits on one line on a narrow phone (it shrinks to fit
  rather than wrapping). The text comes from the dictionaries as
  `splash.phrase`; this ticket adds that one key to both dictionaries (the
  only dictionary edit after ticket 00). The language is the app's language:
  the settings store's language once it is loaded, otherwise the device's
  language through the localization module the app already uses for its
  default.
- **The text.** English: "Every penny counts." Russian: "Копейка рубль бережёт".
  (The user may replace these; it is one entry per dictionary.)
- **The hand-over.** The app's content (the startup gate and everything after
  it, as today) renders when the fonts are loaded and at least 1200 ms have
  passed since the splash view mounted; until then the splash view stays.
  The splash view fades out over about 200 ms as the app appears. A failed
  font load keeps today's behaviour: the app proceeds with the system font
  after the same delay.
- **Nothing else changes** in the root layout's logic (the startup gate, the
  lock, the notification wiring). Web (a smoke-test target only) shows the
  same view.
- **The Categories route's presentation (added to this ticket because it owns
  the root layout file).** The Categories screen of ticket 05 is a full-height
  screen like Accounts and Recurring and must open the same way: add its
  stack entry with the modal presentation next to the entries of those two
  screens. Nothing else about the stack changes.

**Blocked by:** 07 (the splash image).

**Status:** blocked

- [ ] On a cold start the splash shows the navy, the mark at the native splash's size, and then the phrase in the display face; there is no frame of another colour between the native splash and the view, and no flash of the phrase in the system font.
- [ ] The phrase is in English or Russian according to the app's language, fits on one line on a narrow phone, and sits above the home indicator.
- [ ] The app appears once the fonts are loaded and at least 1200 ms have passed, with a short fade; the app lock and the startup gate behave as before.
- [ ] `splash.phrase` exists in both dictionaries with the texts above; no other dictionary key is added.
- [ ] The Categories screen opens as a modal, like Accounts and Recurring, and closes with the back button and the swipe.
- [ ] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest` pass (the architecture test has no new literal to complain about); committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): cold starts in both languages and themes; the phrase's size and place; the length of the splash; the app lock after the splash.

## Outcome

_(filled in by the implementer)_
