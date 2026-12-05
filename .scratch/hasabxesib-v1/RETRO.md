# Retro — HasabXesib v1 build (session ending at 82ef0e5)

Per ask-matt step 4: what would have made this build smoother, as
environment changes (not code changes).

## What worked
- Tracer-bullet tickets worked blockers-first; committing per ticket meant the
  flaky network never cost work — `git log` is the resume point.
- The pure-TS domain seam (ADR-0004) kept 49 Jest tests runnable without native
  modules; money/date/budget/recurring logic was verifiable in seconds.
- Child sessions (deepseek-flash) on disjoint UI tickets + the i18n expansion
  parallelized well; nothing conflicted because tickets touched disjoint files.

## What kept biting → now deterministic
1. `/100` minor-unit bugs appeared in several screens + CSV export (callers
   doing their own conversion instead of `domain/money.ts` helpers).
   → `architecture.test.ts` fails jest on `*100`/`/100` next to amount/minor
   outside `src/domain/money.ts`; standard recorded in AGENTS.md.
2. Chart-library rabbit hole: victory-native 43 needs react-native-skia, whose
   tarball corrupted twice on this network. → ADR-0005 + architecture test
   banning skia/svg/victory imports + "expo export smoke test after dep changes"
   in AGENTS.md.
3. `borderRadius` without `borderCurve: 'continuous'` (iOS corner clipping) was
   fixed in ~10 places by hand in the review round → architecture test scans
   tsx for borderRadius without borderCurve within 4 lines.
4. Bare `yarn` (run once by accident) clobbered node_modules mid-install.
   → AGENTS.md: never yarn; `npm ci --prefer-offline --legacy-peer-deps` only.

## Judgement calls → coding standards (AGENTS.md)
- Custom category names are literal, never translated (`nameKey: null`).
- Validation errors are i18n keys, not raw strings.
- useShallow selectors instead of whole-store subscriptions.
- Hand-rolled View charts until skia installs reliably.

## What a next build starts from
- AGENTS.md at repo root (new), architecture tripwire tests in the suite,
  HANDOFF.md resume protocol. No code was changed by this retro.

## Still open (human steps)
- Run the app on a real device (`npx expo start`) — bundle export is green but
  no on-device pass has happened yet.
- v2 candidates if wanted: per-account currencies, web target, cloud sync —
  all deliberately out of v1 scope.

## Addendum — on-device pass (Expo Go, Android)
The first real-device run caught what CI couldn't:
1. `Intl.DisplayNames`/`Intl.supportedValuesOf` don't exist in Hermes → app
   crashed at module load (and surfaced as "missing default export" route
   warnings). Fixed with static `currencyData.ts` + a Hermes-simulation jest
   test. Lesson: bundle export ≠ runtime; simulate the device JS engine in tests.
2. Worklets 0.14.0 (JS) vs 0.13.0 (Expo Go native) mismatch via
   reanimated/gesture-handler → removed all three packages (app needs no
   gestures/animations). Lesson: prefer zero native-animation deps when the
   target includes Expo Go.
3. `setNotificationChannelAsync` NPE in Expo Go → skipped when
   `Constants.appOwnership === 'expo'`; all notification calls wrapped.
4. Web smoke test needs `wasm` in metro assetExts for expo-sqlite → added
   metro.config.js. Web stays dev-only (ADR-0001).
5. `npx expo install --check` advisory (flash-list 2.3.3 vs 2.3.2) → aligned.

6. "Maximum update depth exceeded" on fresh installs: `<Redirect>` outside the
   navigator AND any effect depending on `router` loop, because expo-router
   gives the router a new identity per navigation. Fixed with a ref-guarded
   effect (`StartupGate`). Verified on a real device over adb (logcat clean).
   Lesson: on-device logcat testing via `adb reverse` + `am start` is now part
   of the verify step for navigation changes.

# Retro — Phase 6 (prototype parity, session ending at f836f11)

Ten implementer subagents worked at once in one working tree, then one
two-axis review. What would have made the run smoother, as environment changes.

## What kept biting → now deterministic
1. Two screens shipped hairline edges where every prototype draws 1px →
   `architecture.test.ts` fails on `StyleSheet.hairlineWidth` outside the three
   shared pieces still to convert (`Card`, `DateField`, `SegmentedControl`).
2. One literal radius equal to a token value passed implementation and was
   caught only by review → the same test pins the count of such literals per
   file (32 at Phase 6 end); the numbers may only go down.
3. Three screens painted the status-bar strip with the sky colour → the test
   fails on a `Screen` whose `background` is not `c.background`.
4. Nothing ran the checks on commit: scripts existed, but there was no hook and
   no CI (no remote) → `npm install` / `npm ci` now point git at
   `.githooks/pre-commit` (type check, lint, tests, about 10 s).

## Judgement calls → AGENTS.md
- The tab dock sits in the page flow; an implementer sized padding for a
  floating dock and left about 110 of empty space on two screens. The layout
  fact is now a navigation pointer under UI conventions.
- Subagent replies were lost at the context compaction; the handoff could be
  written only because implementers had also written their phone-pass items
  into their ticket files. That is now the rule.
- One spec reviewer for ten tickets ran 20 minutes and had to be interrupted:
  one reviewer per three or four tickets, with a ten-minute limit.
- The stale review fixed point (`2c223f7`) now reads the end of Phase 6.

## Environment (outside the repo)
- `~/.vibe/worktrees` is now a trusted folder, so the orchestration skill's
  per-implementer copies can run unattended; this run needed a shared tree
  with file-ownership rules instead.
- The retro skill asks for `writing-for-agents`; this machine has
  `writing-fragments` instead. Not changed.
