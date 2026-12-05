# HasabXesib — agent conventions

Coding standards distilled from the v1 build's code-review + retro. Enforced
where possible by `src/domain/__tests__/architecture.test.ts` (run `npx jest`);
the rest is convention — follow it in every edit.

## Money (ADR-0003)
- All amounts are integer minor units (`Money = number`). Conversion to/from
  display units happens ONLY via `src/domain/money.ts` helpers
  (`toMinor`, `fromMinor`, `minorToInputString`, `parseAmountInput`,
  `currencyExponent`). Never write `* 100` / `/ 100` next to an amount
  anywhere else — the architecture test fails on it.

## Dependencies
- Exact pinned versions in package.json; `package-lock.json` is committed.
- Install: `npm ci --prefer-offline --no-audit --no-fund --legacy-peer-deps --fetch-timeout=120000`
  in a retry loop; after failures run `npm cache verify`.
- `npm install <pkg>@<exact> …` for additions (same flags). If it fails with
  `ETARGET No matching version found for …`, a stale packument is cached
  (seen with `yargs`): rerun with `--prefer-online`. Do NOT retry a failed
  `npm install` blindly — a failed reify can leave `node_modules` gutted;
  restore with `npm ci` first, then retry.
- NEVER run bare `yarn` — it ignores the lockfile and clobbers node_modules on
  a flaky network.
- No victory-native / react-native-svg / react-native-skia (ADR-0005: skia
  peer tarball corrupts on this network). Charts are hand-built Views.
- After any dependency change, smoke-test with `CI=1 npx expo export --platform android`.

## Typography
- Fonts load in `src/theme/fonts.ts` (`useAppFonts`, called once in
  `app/_layout.tsx`, which holds the splash screen until they resolve). Import
  each weight on its own (`@expo-google-fonts/inter/700Bold`) so the bundle
  carries only the files the app loads.
- `fontFamily` is set ONLY through the type tokens in `src/theme/tokens.ts`
  (`theme.type.display.*` = Space Grotesk 700, `theme.type.body.*` = Inter) —
  the architecture test fails on a literal anywhere else. A new family goes in
  the `FontFamily` union AND the `fontAssets` map (both compile-checked).
- A role token is a complete `TextStyle` (family, size, weight, tracking,
  line-height, tabular where the figure is money): spread it, then add colour:
  `style={[theme.type.body.rowTitle, { color }]}``. Display roles are always
  weight 700; body weights come from the matching Inter file, so never set a
  `fontWeight` without its token.
- `theme.type.legacy.*` (the ticket-21 size numbers) is frozen: no new usages;
  screens still on it move to roles in their own tickets.

## i18n
- `src/i18n/en.ts` is the source of truth (`as const` + exported `Dictionary`
  widen type); `src/i18n/ru.ts` must satisfy `Dictionary` — parity is
  compiler-enforced and checked by `i18n.smoke.test.ts`.
- All user-facing strings go through the dictionaries. Validation errors are
  keys (`ValidationErrorKey`), rendered as `t(`errors.${key}`)`.
- Custom categories are NEVER translated: `nameKey: null` → literal name.
  Use `useCategoryLabel()` for any category name.

## Hermes / Expo Go runtime gotchas (found by on-device testing)
- Hermes has Intl.NumberFormat/DateTimeFormat but NOT Intl.DisplayNames or
  Intl.supportedValuesOf — never call those at runtime. Currency names come
  from the static `src/domain/currencyData.ts` table (generated from ICU);
  `currencies.test.ts` has a Hermes-simulation test that deletes both APIs.
- expo-notifications: `setNotificationChannelAsync` NPEs in Expo Go (SDK 53+)
  — `androidChannelSetup()` skips it when `Constants.appOwnership === 'expo'`,
  and all notification calls are wrapped so they can never crash the app.
- react-native-reanimated / react-native-worklets / react-native-gesture-handler
  are REMOVED: worklets JS/native version mismatch crashes in Expo Go, and the
  app uses no gestures/animations that need them. Do not re-add without a
  dev-build plan.
- Web is a dev smoke-test target only (v1 ships iOS+Android, ADR-0001);
  `metro.config.js` adds `wasm` to assetExts so expo-sqlite's web build
  resolves. Verify with `CI=1 npx expo export --platform web`.

## Navigation gotcha (expo-router SDK 58)
- Never put `router` (from `useRouter()`) in a `useEffect` dependency array,
  and never render `<Redirect>` from a gate that swaps out the navigator:
  every navigation gives the router object a new identity (transitionMode
  state), so the effect refires and `router.replace` loops forever
  ("Maximum update depth exceeded"). Redirect via a ref-guarded effect with
  primitive deps only (see `StartupGate` in `app/_layout.tsx`).

## UI conventions
- Every `borderRadius` sets `borderCurve: 'continuous'` next to it (iOS).
- Spacing and radii come from `theme.spacing` / `theme.radii` — the prototype
  values have tokens: `spacing.inset` (18), `radii.field` (18), `card` (24),
  `dock` (26), `bandSm` (28), `band` (36).
- Shadows: `boxShadow`, not `elevation`-only FAB shadows (Android).
- The tab dock (`app/(tabs)/_layout.tsx`) sits in the page flow under each
  screen, not over it: content ends at the prototype's own bottom spacing, with
  no clearance for the dock. The only overlay is `FloatingAddButton`; a screen
  that shows it keeps its last row clear of the button (Home's
  `scrollBottomPadding`).
- Edges are 1px, never `StyleSheet.hairlineWidth` (every prototype draws 1px).
  The status-bar strip is the page colour: a `Screen`'s `background` is always
  `c.background`. A literal radius equal to a token value is a tripwire
  (the count per file in `architecture.test.ts` only goes down).
- Screens select from zustand stores with `useShallow`, never whole-store
  `useDataStore()` in render.
- StyleSheet for static styles; dynamic colors inline only.

## Process
- All new work is v2 work: new requests go into `.scratch/hasabxesib-v2/`
  (start from its `IDEAS.md`); v1 gets fixes only.
- Every subagent runs on DeepSeek v4.1 flash with max thinking: spawn it with
  `config_name: "deepseek"` (`.vibe/agents/deepseek.toml`). A child spawned
  without it runs on the main session's model.
- Work tickets blockers-first from `.scratch/hasabxesib-v1/issues/`; commit to
  `main` after every ticket/step (resilience against flaky internet). Never push.
- `npm install` / `npm ci` install the pre-commit hook (`.githooks/pre-commit`:
  type check, lint, tests). When several subagents commit in the same tree,
  implementers commit with `SKIP_PRECOMMIT=1` and the orchestrator runs the
  checks once per wave on the combined tree.
- A subagent writes its outcome into its ticket file (status, rows left open,
  phone-pass items, decisions made); its reply is a summary only, because
  replies are lost at a context compaction.
- Reviewing a wave of tickets: one spec reviewer per three or four tickets, in
  parallel; a reviewer past ten minutes is interrupted and reports what it has.
- Update `.scratch/hasabxesib-v1/HANDOFF.md` at phase boundaries; a fresh
  session reads it first, then `git log`.
- Verify before claiming done: `npx tsc --noEmit && npx eslint . && npx jest`
  and `CI=1 npx expo export --platform android`.
- Fixed point for the next code-review diff: `696c77d` (end of Phase 6).
