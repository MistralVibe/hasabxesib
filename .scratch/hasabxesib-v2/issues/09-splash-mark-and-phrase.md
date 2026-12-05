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

**Status:** code complete (2026-12-05). Open items: the build check (no `expo`
command was run in this lane — the orchestrator runs it on the combined tree)
and the phone pass below.

- [ ] On a cold start the splash shows the navy, the mark at the native splash's size, and then the phrase in the display face; there is no frame of another colour between the native splash and the view, and no flash of the phrase in the system font. (Built as described; the frames are only visible on a device — see the phone pass.)
- [ ] The phrase is in English or Russian according to the app's language, fits on one line on a narrow phone, and sits above the home indicator. (One line + shrink-to-fit and the bottom margin are in the code; the rendering is the phone pass.)
- [ ] The app appears once the fonts are loaded and at least 1200 ms have passed, with a short fade; the app lock and the startup gate behave as before. (The rule is unit-tested; the lock and the gate are untouched and on the phone pass.)
- [x] `splash.phrase` exists in both dictionaries with the texts above; no other dictionary key is added. (`en.ts` is the source of truth: `splash: { phrase: 'Every penny counts.' }`; `ru.ts` carries `splash: { phrase: 'Копейка рубль бережёт' }` and satisfies `Dictionary`; `app/__tests__/splash.test.ts` asserts both texts and that `splash` has `phrase` only.)
- [x] The Categories screen opens as a modal, like Accounts and Recurring, and closes with the back button and the swipe. (`app/_layout.tsx`: `<Stack.Screen name="categories" options={{ presentation: 'modal' }} />` next to the accounts and recurring entries; the closing gesture is the phone pass.)
- [x] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest` pass (the architecture test has no new literal to complain about); committed to main with `SKIP_PRECOMMIT=1`, never pushed. (tsc clean; eslint clean on `app/_layout.tsx`, `app/__tests__/splash.test.ts`, `src/i18n/en.ts`, `src/i18n/ru.ts`; jest 27 suites / 320 tests pass, 6 of them the new splash test.)
- [ ] Phone pass (listed in the Outcome for the user): cold starts in both languages and themes; the phrase's size and place; the length of the splash; the app lock after the splash.

## Outcome

**Status:** code complete (2026-12-05). Everything the ticket asks for is in
`app/_layout.tsx`, `src/i18n/en.ts`, `src/i18n/ru.ts` and one new test file.
No dependency, no asset and no other file was touched.

**What was built.**

- **The splash view** (`SplashView`): a full-screen `#0F172A` view — the
  icon's Dusk navy — with `assets/splash-icon.png` drawn as a square the width
  of the window (via `useWindowDimensions`), centred, and the phrase over it.
  It is rendered from the root layout's very first frame, inside the existing
  `SafeAreaProvider` / `ThemeProvider` / `I18nProvider`, so the phrase's
  language is the provider's own rule (the settings store's language once it
  loads, otherwise the device's).
- **The native splash** is still held at module scope
  (`preventAutoHideAsync`), and `hideAsync()` moved into a mount effect of
  `SplashView`, i.e. it runs after the view's first render.
- **The phrase**: `splash.phrase` through `t()`, in
  `theme.type.display.qualifier` (Space Grotesk 700, 17, tracking -0.3 — the
  display role inside the ticket's 15–17 range), coloured
  `buildTheme('dark').colors.textSecondary` (#94A3B8), `numberOfLines={1}` +
  `adjustsFontSizeToFit`, `textAlign: 'center'`, horizontal padding
  `spacing.inset`, and `bottom: insets.bottom + round(windowHeight * 0.1)` so
  it sits a tenth of the screen above the bottom safe area. It is
  `opacity: 0` until the fonts are ready — loaded *or* failed — and then fades
  to 1 over 200 ms with `Animated`, so it never flashes in the system font.
- **The hand-over** (`SplashSequence` + the pure `splashHandedOver` rule):
  the wait starts when the splash view mounts; an effect sleeps out whatever
  is left of `SPLASH_HOLD_MS` (1200) and the pure rule decides
  (`fonts ready && elapsed >= 1200`). A late font load re-runs the effect with
  no wait left, so the app appears on the render that brings the fonts; a
  failed load counts as ready, which keeps today's system-font fallback after
  the same delay. On hand-over the app content (the startup gate and the
  `Stack`, unchanged) mounts *under* the splash, which fades out over 200 ms
  and then unmounts.
- **The Categories entry**: `<Stack.Screen name="categories" options={{ presentation: 'modal' }} />`
  next to accounts and recurring. Nothing else in the stack changed.
- **Dictionaries**: the one new key, `splash.phrase`, in both files.
- **Test** (`app/__tests__/splash.test.ts`): the hand-over rule — it holds
  while the fonts load however long the splash has been up, holds to 1200 ms,
  proceeds after a failed load at the same mark, and takes the hold as a
  parameter — plus the two dictionary texts and the fact that `splash` has no
  key but `phrase`.

**Rows left open.** The on-device boxes of the checklist (the frames between
the native splash and the view, the phrase's rendering, the fade and the lock)
and the `expo export` check, which this lane does not run.

**Decisions made.**

1. The hand-over lives in a pure exported function, `splashHandedOver(fonts,
   elapsedMs, holdMs)`, and the timer only decides *when to ask it*: that is
   the seam the ticket asks for, and it keeps the 1200 ms as one number.
2. The phrase's colour is the dark theme's secondary text token even in the
   light theme, because the splash is the icon's navy in both themes and the
   light theme's `textSecondary` (#64748B) would not read on it. The navy
   itself is the literal `#0F172A` used once, as the ticket allows: the
   theme's dark `background` is #0A0E17, not the icon's colour.
3. `display.qualifier` (17) is the role used; no new token was added.
4. The splash is navy in both themes, so `SplashView` renders
   `<StatusBar style="light" />`. It is mounted after the existing
   `ThemedStatusBar` and, with expo-status-bar's stack by mount order, it wins
   only while the splash exists and pops when the splash unmounts. Without it
   a light-theme app would draw dark icons on the navy.
5. `SplashView` hides the native splash from its own mount effect, as the
   ticket prescribes; whether the PNG is already decoded on that first frame
   is a phone observation, not something the code can assert.
6. The phrase's bottom margin uses the window height with the bottom safe-area
   inset added, so it clears the home indicator by the same tenth on every
   device.
7. The jest test imports the root layout for its rule only, so it stubs
   `expo-notifications`: that module's own scope sets a notification handler
   which jest-expo's mock cannot complete, and the rule under test touches
   none of it.

**Checks run in this lane.** `npx tsc --noEmit` — clean. `npx eslint
app/_layout.tsx app/__tests__/splash.test.ts src/i18n/en.ts src/i18n/ru.ts` —
clean. `npx jest` — 27 suites, 320 tests, all pass. No `expo` command was run
(the orchestrator runs the export on the combined tree).

**For the user's phone pass.**

1. Cold start with the app in English and in Russian: the navy, then the mark,
   then the phrase; nothing of another colour between the system splash and
   this view, and no flash of the phrase in the system font.
2. The phrase's size and place on the narrowest phone available: one line,
   centred, a tenth of the screen above the home indicator, readable on navy.
3. Light theme and dark theme cold starts: the splash looks the same in both,
   and the status-bar icons are light over the navy; after the splash the
   status bar returns to the theme's own icons.
4. The length of the splash: about 1.2 s plus the 0.2 s fade, longer when the
   fonts load slowly. Say if it should be shorter or longer
   (`SPLASH_HOLD_MS` in `src/domain/splash.ts`).
5. With the app lock on: the lock sheet still asks after the splash, and the
   unlock button works as before.
6. Settings → Categories opens as a modal like Accounts and Recurring, and
   closes with the back button and the swipe.
7. A failed font load: the app appears after the same delay with the system
   font, no phrase in the system font.
