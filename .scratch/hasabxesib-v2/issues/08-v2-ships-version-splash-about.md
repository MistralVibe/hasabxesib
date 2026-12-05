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

**Status:** code complete (2026-12-05). Open items: the two `expo export`
checks (the orchestrator's to run — no expo command was run here) and the
phone pass below. One deliberate deviation from the lane brief, explained
under "Decisions": the splash background is set through the
`expo-splash-screen` config plugin entry, because SDK 58 no longer reads a
top-level `splash` key.

- [x] The app configuration's version is 2.0.0 and the About card shows "Version 2.0.0". (`app.json` `expo.version`; the card keeps reading `Constants.expoConfig?.version`, whose fallback now says `2.0.0` too.)
- [x] The splash background is the Dusk navy and the splash shows the mark on it, in both themes. (The background is `#0F172A` in the `expo-splash-screen` plugin entry — one prop, no `image`, so light and dark use the same navy; the mark itself is drawn by the splash view of ticket 09 on that navy. The native splash's navy only appears in a development or release build, never in Expo Go.)
- [x] The About card shows the icon at 48 with continuous rounded corners above the name and version. (`assets/icon.png` — the general icon, the mark on the Dusk navy — at 48×48, `borderRadius: theme.radii.sm` (10) with `borderCurve: 'continuous'`.)
- [ ] The full checks pass on the combined tree: `npx tsc --noEmit`, `npx eslint .`, `npx jest`, `CI=1 npx expo export --platform android` and `CI=1 npx expo export --platform web`. (`npx tsc --noEmit` clean; `npx eslint "app/(tabs)/settings.tsx" src/domain/__tests__/appConfig.test.ts` clean; `npx jest` 26 suites pass, the only failure is `app/__tests__/splash.test.ts`, a new untracked file of ticket 09's lane that fails at import time in `app/_layout.tsx` — `TypeError: handleSubscription.remove is not a function` from `expo-notifications`; not this lane's file, not touched. The two `expo export` runs are the orchestrator's.)
- [ ] Committed to main with `SKIP_PRECOMMIT=1`, never pushed. (Committed with `SKIP_PRECOMMIT=1`, not pushed.)
- [ ] Phone pass (listed in the Outcome for the user): the splash on a cold start; the About card in both themes.

## Outcome

**What was built.**

- `app.json`: `expo.version` `1.0.0` → `2.0.0`. The splash background is
  `#0F172A` (the Dusk navy, the same value as `android.adaptiveIcon.backgroundColor`
  and `android-icon-background.png`), declared as
  `["expo-splash-screen", { "backgroundColor": "#0F172A" }]` in `expo.plugins`.
  Nothing else in the file changed: no dependency, no other plugin, no other
  key, no image reference. `package.json` and the lockfile are untouched
  (`expo-splash-screen` 58.0.15 was already a dependency).
- `app/(tabs)/settings.tsx`, the About card: the placeholder glyph (a circled
  `add-circle-outline` at the card's right edge) is replaced by the app's own
  icon — `assets/icon.png`, the general icon with the mark on the navy — at
  48×48 above the name and the version line, in a centred column
  (`alignItems: 'center'`), 8 between the icon and the name (`theme.spacing.sm`)
  and 2 between the name and the version, as before. The image is the plain
  React Native `Image` (`expo-image` is not a dependency), needs no new
  dependency, carries no accessibility label (`accessible={false}`: on iOS an
  image with a label is its own VoiceOver element, and the name beside it says
  what it is). Corners: `borderRadius: theme.radii.sm` (10) with
  `borderCurve: 'continuous'`. The name and version styles are the same roles
  as before (`body.rowTitleBold`, `body.small`).
- `src/domain/__tests__/appConfig.test.ts` (new): reads `app.json` as data (no
  expo runtime, no build) and pins three things — the version is `2.0.0`; the
  splash background is `#0F172A` and equals the adaptive icon's background;
  the plugin entry carries nothing but `backgroundColor`, so "no other splash
  setting changes" is a test, not a promise.

**Checks run in this lane.**

| command | result |
| --- | --- |
| `npx tsc --noEmit` | exit 0, no output (whole tree, other lanes' files included) |
| `npx eslint "app/(tabs)/settings.tsx" src/domain/__tests__/appConfig.test.ts` | exit 0, no output |
| `npx jest src/domain/__tests__/appConfig.test.ts src/domain/__tests__/architecture.test.ts` | 2 suites, 11 tests pass — the architecture radii counter for `settings.tsx` is still absent (0), the `borderCurve` rule is satisfied |
| `npx jest` | 26 of 27 suites pass, 314 tests; the one failure is `app/__tests__/splash.test.ts` (ticket 09's lane, untracked, in flight) — `TypeError: handleSubscription.remove is not a function` raised by `expo-notifications` when that test imports `app/_layout.tsx` at module scope. Not this lane's file; left alone. |

No `expo` command was run here (the orchestrator runs the exports on the
combined tree), and nothing was pushed.

**Decisions.**

1. **The splash background goes through the `expo-splash-screen` plugin entry,
   which is the one deviation from this lane's brief ("no plugin").** The
   brief assumes a splash setting already exists in `app.json`; it does not —
   the file had no splash configuration at all, and SDK 58's config type has no
   top-level `splash` key any more (`@expo/config-types` 58 only carries
   `web.splash`; `@expo/prebuild-config` reads no legacy splash config). The
   splash is owned entirely by `expo-splash-screen`'s config plugin, which is
   only applied when it is listed: `plugin/build/withSplashScreen.js` passes
   its props straight to the iOS and Android splash mods and ignores
   `config.splash`. Writing the legacy key would have looked right in the diff
   and changed nothing on the device, so the brief's outcome ("the splash
   background is the Dusk navy", "no frame of another colour" between the
   native splash and ticket 09's view) could not have been delivered that way.
   The entry adds no dependency (`expo-splash-screen` 58.0.15 is already
   pinned), no other plugin and no other key, and carries exactly one prop —
   if the orchestrator prefers the letter of the brief, the whole change is
   those five lines in `plugins`, and `appConfig.test.ts`'s two splash tests
   would go with it.
   - Only `backgroundColor`, no `image`: ticket 09's splash view draws
     `splash-icon.png` itself, and the brief says no other splash setting
     changes. A missing image is supported by the plugin (iOS skips the
     imageset, Android writes a transparent launch drawable), and light and
     dark both take the same navy, so the splash is navy in both themes.
2. **The corner radius is `theme.radii.sm` (10), not the literal 10.6.** The
   architecture test's literal-radius regex counts `borderRadius: 10` and,
   because `\b` matches before the decimal point, `borderRadius: 10.6` reads
   as a `10` literal too — and `settings.tsx` is not in the expected counts at
   all, so any literal there raises the counter from 0 to 1 and fails the
   test. 10 is the nearest token, 20.8 % of 48 against the ticket's 22 %
   (0.6 point difference, invisible at 48 points).
3. **The circled `add-circle-outline` glyph is gone.** It was the placeholder
   for the app's mark at the card's right edge; the brief asks for the icon
   above the name and version in a centred card, which a `space-between` row
   with a floating glyph cannot be. `styles.aboutRow` and `styles.leaf` went
   with it; `styles.flex` stays (the Security and Reminders rows use it) and
   the `Ionicons` import stays (the Manage rows' chevrons).
4. **The obsolete version fallback moved with the config.** The card reads
   `Constants.expoConfig?.version`; its `?? '1.0.0'` fallback (used only when
   the config is unavailable) now says `'2.0.0'`, so the card cannot claim an
   older version than the app.
5. **No new seam.** The screen change is presentational; the architecture test
   already guards the two mechanical rules it touches (`borderCurve` next to
   every `borderRadius`, no literal radius), and the config change is covered
   by `appConfig.test.ts`. Rendering `settings.tsx` in jest would drag in
   `expo-notifications`, `expo-document-picker`, `expo-sqlite` and the stores
   — the same import-time failure ticket 09's scratch test is hitting now —
   so the About card's look and place are the phone pass's business, as the
   SPEC's testing decisions say.

**Rows left open.**

- `CI=1 npx expo export --platform android` and `CI=1 npx expo export --platform web`
  exit 0 on the combined tree (the orchestrator's).
- `app/__tests__/splash.test.ts` (ticket 09's lane) fails to import; ticket
  09's implementer or the orchestrator has to fix it. Nothing in this lane
  touches it.
- The next development or release build must be made for the native splash's
  navy to appear (`npx expo run:android --device`); a prebuild picks the
  plugin entry up, an already-installed binary does not.

**For the user's phone pass.**

1. **Cold start, both themes:** the launch screen is the Dusk navy, with no
   white (or other colour) frame before the app's own splash view, and the
   mark appears on that navy before the app shows. This needs a fresh
   development/release build; Expo Go always shows its own launch screen.
2. **Settings → About, light theme:** a 48-point app icon (the mark on the
   navy) with soft continuous corners, centred, 8 above "HasabXesib" and 2
   above "Version 2.0.0"; nothing hangs off the card's right edge any more.
3. **Settings → About, dark theme:** the same, with the icon's navy reading as
   its own tile against the dark card and the name and version in the theme's
   text colours.
4. **The version line says "Version 2.0.0"** (and "Версия 2.0.0" with the
   language on Russian).
5. **VoiceOver/TalkBack over the About card:** it announces "HasabXesib",
   "Version 2.0.0" — the icon itself is not a separate stop.
