# Standards review — `d991deb...HEAD` (v2 tickets 00–09)

Scope: `app/` + `src/`. Tooling-enforced rules (money `*100`, `fontFamily`, `borderCurve`, haircuts, radius tripwires, FAB glow) skipped — they pass.
Clean: money stays in integer minor units and every amount goes through `useFormatters`/`money.ts`; all three screens select from zustand with `useShallow`; new radii come from `theme.radii`; `boxShadow` used, no `elevation`; no `type.legacy` added.

## Hard violations (documented standard)

- `app/categories.tsx:663–698` — **AGENTS.md "UI conventions": spacing comes from `theme.spacing`.** New file ships literal `gap: 12`, `paddingHorizontal: 16`, `height: 48/50`, `padding: 24`, `padding: 20`, `gap: 7`. Fix: move them to `theme.spacing.*` (add tokens where none fit).
- `app/(tabs)/reports.tsx:1375,1377,1445,1486` — same rule: `gap: 6`, `paddingHorizontal: 8`, `marginTop: 13`, `marginHorizontal: -10`, `gap: 10`. Fix: tokens, not numbers.
- `src/services/backup.ts:233` — **AGENTS.md "i18n": all user-facing strings through the dictionaries.** `dialogTitle: 'HasabXesib backup'` is an English literal in the Android share sheet. Fix: take the title as a parameter, pass `t(...)` from the screen.
- `src/services/backup.ts:156,177,211` — English `Error` text reaches the user through `app/(tabs)/settings.tsx:190,274` (`${t('errors.importFailed')}: ${outcome.error}`). Fix: return a `ValidationErrorKey`-style code, translate at the screen.

## Judgement calls (baseline smells)

- **Duplicated Code** `app/categories.tsx:128–160` — `GradientPill`/`GhostPill` are copied from `app/accounts.tsx:43–75` (comment even says "the Accounts screen's action pills"). Fix: one `src/components/ui/Pill.tsx`, called from both.
- **Duplicated Code** `src/stores/useDataStore.ts:186–203` — the `deletedBudgetId` → dynamic-import → `cancelBudgetAlert` block appears twice (and again at :213). Fix: one private `cancelBudgetAlertSoon(id)`.
- **Duplicated Code** `app/(tabs)/reports.tsx:949,967,1117` — `Math.round(row.share * 100)` three times. Fix: `percentOf(share)` next to `pieSlices`.
- **Primitive Obsession** `app/_layout.tsx:35` — the splash navy `'#0F172A'` lives here, in `app.json`'s splash plugin and the adaptive icon, and is asserted literally in `appConfig.test.ts:2030`. Fix: one named constant/token both read.
- **Middle Man** `src/domain/backupFiles.ts:71` — `isBackupFileName` only wraps `backupDateFromFileName(name) !== null`, and `backup.ts:93,196` re-parses names already filtered. Fix: parse once into `{name,date}` and filter on that.
- **Divergent Change** `app/_layout.tsx:33–190` — the pure hand-over rule, the splash view and the sequence now share the route file; `app/__tests__/splash.test.ts` must stub `expo-notifications` just to import it. Fix: `splashHandedOver` → `src/domain/`.

## Resolution

All findings fixed in `a6c528b` unless marked otherwise. Checks on the committed
tree: `npx tsc --noEmit` clean, `npx eslint .` clean, `npx jest` 28 suites /
320 tests pass (the pre-commit hook ran the same three).

### Hard violations

- **`app/categories.tsx:663–698` — Fixed (`a6c528b`).** Every literal with a
  token of exactly its value now reads the token at the use site (`row`,
  `field` and the move sheet's `chip` take `paddingHorizontal: theme.spacing.md`
  (16); the move sheet's `overlay` takes `padding: theme.spacing.lg` (24)),
  and the values came out of the static sheet. **Left over, no token of that
  value:** `gap: 12` and `paddingVertical: 12` (`row`), `height: 50` (`field`),
  `width/height: 44` (`closeBtn`), `48` (`iconChip`), `32` (`colorDot`),
  `padding: 20` (`sheet`), `gap: 7` and `paddingVertical: 12` (`chip`),
  `gap: 10` (`sheetFooter`), `maxWidth: 380`. No token was invented.
- **`app/(tabs)/reports.tsx:1375,1377,1445,1486` — Fixed (`a6c528b`), as far as
  tokens exist.** The pie name pill takes `paddingHorizontal: theme.spacing.sm`
  (8) and, from the same block, `paddingVertical: theme.spacing.xs` (4).
  **Left over, no token of that value:** `gap: 6` (1375), `marginTop: 13`,
  `marginHorizontal: -10`, `paddingHorizontal: 10` (1445), `gap: 10` (1486).
  Also left, outside the listed lines: `marginTop: 14` (`catRowFirst`),
  `marginTop: 5` (`catPct`), `gap: 14`/`gap: 6` (the bars' header and legend).
- **`src/services/backup.ts:233` — Fixed (`a6c528b`).** `shareFileCopy(uri,
  dialogTitle)` takes the title and `app/(tabs)/settings.tsx` passes
  `t('settings.backupShareTitle')` (`HasabXesib backup` / «Резервная копия
  HasabXesib», added to both dictionaries). `exportJsonBackup` carried the same
  literal, so it takes the same title parameter and the screen passes the same
  key. `exportCsv`'s `'HasabXesib CSV'` is left: an app name plus a format
  acronym, no English word to translate — say if it should be a key too.
- **`src/services/backup.ts:156,177,211` — Fixed (`a6c528b`).** The module
  returns `BackupErrorKey` (`backupUnreadable`, `backupFolderUnavailable`,
  `backupWriteFailed`, `backupNotFound`, reusing `importInvalid` and
  `importFailed`), thrown as a `BackupFailure` and mapped by `backupErrorKey`;
  `importJsonBackup`, `restoreLatestBackup` and
  `removeAllTransactionsWithBackup` report it. `errorMessage` (the English
  text) is gone. The screens render the key through the dictionary at
  `app/(tabs)/settings.tsx:190` and `:277`; four `errors.*` keys were added to
  both dictionaries (the type makes every union member a real key).

### Judgement calls

- **Duplicated Code, the action pills — Fixed (`a6c528b`).** The two copies
  were the same drawing (48 tall, fully rounded, the 15/700 label; the
  Categories copy only added `accessibilityLabel` and put the radius inline),
  so `GradientPill` and `GhostPill` moved to `src/components/ui/Pill.tsx` and
  both screens import them. `SurfacePill` stays in `app/accounts.tsx`: it has
  one user and the finding did not name it.
- **Duplicated Code, `src/stores/useDataStore.ts` — Fixed (`a6c528b`).** One
  private `cancelBudgetAlertSoon(id)` next to the store; `deleteCategory`,
  `moveCategoryAndDelete` and `removeBudget` call it.
- **Duplicated Code, `Math.round(row.share * 100)` — Fixed (`a6c528b`).**
  `percentOf(share)` sits next to `pieSlices` in `src/domain/pie.ts`, the three
  Reports call sites use it, and `src/domain/__tests__/pie.test.ts` covers it.
- **Primitive Obsession, the navy `#0F172A` — Fixed (`a6c528b`).** `ICON_NAVY`
  is exported from `src/theme/tokens.ts` (with the comment naming
  `android-icon-background.png` and the splash plugin),
  `app/_layout.tsx` paints it, and `src/domain/__tests__/appConfig.test.ts`
  asserts app.json's two values against it.
- **Middle Man, `isBackupFileName` — Fixed (`a6c528b`).** The domain parses once:
  `backupFilesIn(names)` returns `{ name, date }[]`, `src/services/backup.ts`
  reads the folder through it and filters on the parsed entries for both the
  newest backup and the older ones to delete. `isBackupFileName` and
  `outdatedBackupFiles` are gone (adding a second wrapper would have kept the
  duplication the finding names); their tests moved to `backupFilesIn`, which
  keeps the same near-miss and impossible-date cases.
- **Divergent Change, `splashHandedOver` in a route file — Fixed (`a6c528b`).**
  The rule and `SPLASH_HOLD_MS` live in `src/domain/splash.ts`; its tests moved
  to `src/domain/__tests__/splash.test.ts`, which needs neither the layout nor
  the `expo-notifications` stub. `app/__tests__/splash.test.ts` keeps only the
  dictionary tests for the phrase.
