# Review — SPEC axis, `git diff d991deb...HEAD`

Scope read: SPEC.md, tickets 00–09 (What to build + acceptance + Outcome), `app/_layout.tsx`,
`app/(tabs)/reports.tsx`, `app/(tabs)/settings.tsx`, `app.json`, `src/domain/{pie,barChart,trendChart,backupFiles,categoryStyle}.ts`,
`src/services/backup.ts`, `src/i18n/{en,ru}.ts`. Icons (tickets 07/09) are binary: not judged.

## Findings

- **Judgement call — `app/(tabs)/reports.tsx:39` (with the bar card's title row):** ticket 02 says "The card's caption \"Last 12 months\" and the chart height stay as they are", but the string "Last 12 months" no longer appears in the file (`WINDOW_MONTHS = 12` only); if the caption text was dropped from the card rather than moved to a key, it is a missing requirement. Fix: confirm the caption still renders, and restore it if it does not.
- **Judgement call — `app/_layout.tsx:37-38`:** SPEC "The splash screen" says the phrase takes "a theme colour … (the dark theme's secondary text colour or its accent; no new colour literal if a token exists)". The phrase colour correctly derives from `buildTheme('dark')`, but the navy is a bare literal `SPLASH_BACKGROUND = '#0F172A'`, duplicated from `app.json`. Fix: read it from one constant (the ticket names the same value in `app.json` and the adaptive icon).
- **Judgement call — `app/(tabs)/settings.tsx:552`:** ticket 08 says "the About card reads it from there, as it does today"; the fallback was rewritten to the literal `'2.0.0'`, so the version can now be reported wrongly if `expoConfig` is missing. Fix: keep the previous fallback or drop it rather than pinning v2 by hand.
- **Judgement call — `app/_layout.tsx:44-56`:** `splashHandedOver` is a pure rule exported from a route file, while SPEC "Testing decisions" says "No new seam is introduced". Not forbidden, but the rule belongs in a domain module if it must be tested.
- **Judgement call — `app/_layout.tsx:301`:** ticket 09 says "Nothing else changes in the root layout's logic", yet `RootLayout` now wraps `StartupGate` in `SplashSequence` and drops the `if (!ready) return null` early return; the ticket asked for exactly this hand-over, but the change to what renders when fonts fail (content mounts only after the same hold) is worth a phone check.

## No findings

Ticket 00 dictionaries (keys and wording match the tables; `splash.phrase` = "Every penny counts." / «Копейка рубль бережёт»);
tickets 01/pie, 02 bar geometry, 04 `trendNearestIndex`, 06 sizes (`PIE_SIZE` 224, hole inset 26, explode 8, fade 0.45,
pill margin 12) and 03's backup name pattern / `notifiedAlerts` reset — all present and as specified.
Scope creep: none seen beyond the above.

## Resolution

Fixed in `a6c528b` unless marked otherwise; checks on that tree: `npx tsc
--noEmit` clean, `npx eslint .` clean, `npx jest` 28 suites / 320 tests pass.

- **`app/(tabs)/reports.tsx:39` — Fixed (`a6c528b`): no defect to repair.** The
  caption was moved to the dictionaries, not dropped:
  `t('reports.lastMonths')` (`Last 12 months` / «Последние 12 месяцев») renders
  under the bars card's title (`app/(tabs)/reports.tsx:1186`) and under the
  trend card's (`:1217`); only `WINDOW_MONTHS = 12` remains at line 39. Ticket
  02's "the caption stays as it is" holds.
- **`app/_layout.tsx:37–38` — Fixed (`a6c528b`).** The navy is one exported
  constant, `ICON_NAVY` in `src/theme/tokens.ts`, which the splash view paints
  and `src/domain/__tests__/appConfig.test.ts` compares with app.json's adaptive
  icon background and splash plugin background (app.json cannot import it).
- **`app/(tabs)/settings.tsx:552` — Deferred.** The About card's `'2.0.0'`
  fallback is the v1 pattern with the new number, exactly "as it does today"
  (ticket 08), so it stays: pinning the string to the release is what the
  ticket asked for, and the real fix is to read the version without a fallback
  in a later ticket.
- **`app/_layout.tsx:44–56` — Fixed (`a6c528b`).** `splashHandedOver` and
  `SPLASH_HOLD_MS` moved to `src/domain/splash.ts` (with `FontState`); the rule
  is tested in `src/domain/__tests__/splash.test.ts` with no layout or
  notification stub, and `app/__tests__/splash.test.ts` keeps only the
  dictionary tests.
- **`app/_layout.tsx:301` — Fixed as documentation (`a6c528b`).** The behaviour
  is the ticket's own hand-over (content mounts under the fading splash; a
  failed font load proceeds after the same hold), so nothing changed in it. The
  observation it raises is now a phone-pass item: item 7 of ticket 09's
  "For the user's phone pass" — "a failed font load: the app appears after the
  same delay with the system font, no phrase in the system font". The device
  check itself is still the user's.
