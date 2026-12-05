# 08: v2 ships: the version, the splash background and the icon on the About card

**What to build:** The app says it is version 2.0.0, its splash screen shows
the new mark on the Dusk navy, and the About card on Settings shows the icon
above the app's name and version.

- **Version.** The app configuration's version becomes 2.0.0 (the About card
  reads it from there, as it does today).
- **Splash.** The splash screen's background colour becomes the icon's Dusk
  navy (the adaptive icon's background colour), so the splash icon (the mark
  on transparency, from ticket 07) sits on the same navy as the icon. No other
  splash setting changes: the layout holds the splash until the fonts load, as
  today.
- **About card.** The general icon image is shown at 48 by 48 with the
  platform's continuous rounded corners (the iOS rounded-square proportion,
  about 22 percent), above the app's name and the version line, centred as the
  card's content is. It uses the image component the app already uses (no new
  dependency), and it has no accessibility label of its own (the name next to
  it says what it is).

**Blocked by:** 03 and 05 (the Settings screen file), 07 (the images).

**Status:** blocked

- [ ] The app configuration's version is 2.0.0 and the About card shows "Version 2.0.0".
- [ ] The splash background is the Dusk navy and the splash shows the mark on it, in both themes.
- [ ] The About card shows the icon at 48 with continuous rounded corners above the name and version.
- [ ] The full checks pass on the combined tree: `npx tsc --noEmit`, `npx eslint .`, `npx jest`, `CI=1 npx expo export --platform android` and `CI=1 npx expo export --platform web`.
- [ ] Committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): the splash on a cold start; the About card in both themes.

## Outcome

_(filled in by the implementer)_
