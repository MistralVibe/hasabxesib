# HasabXesib v1 — session handoff (READ THIS FIRST in a new session)

Repo root: /Users/serdaratamuradov/shaxsi/projects/vibe/hasabxesib — everything is at the repo root (the `.agents/skills/` folder is Matt Pocock's skill pack prepared FOR this project, not the project). Branch `main`, never push. Parity audit taken at `54b3c98` (see the "Parity audit" section below). Review fixed point: `2c223f7`.

## Standing rules (user decisions of 2026-12-05; they stand until the user changes them)

1. **All new work goes to v2, not v1.** Anything new the user asks for is added
   to `.scratch/hasabxesib-v2/` (it starts from `IDEAS.md` there), and is built
   as v2. v1 gets only fixes to what it already has.
2. **Every subagent runs on DeepSeek v4.1 flash with max thinking** (the alias
   `deepseek-v4-1-flash-1017` in the user's `~/.vibe/config.toml`, which sets
   its thinking level to `max`). This replaces the earlier per-phase choices
   (deepseek for Phase 4, glm 5.3 for Phase 5).
   - **How it is done in Vibe:** a child spawned without a `config_name` runs
     on the MAIN session's model, whatever the main session uses. In this
     harness the implementers of tickets 53-58 ran that way, on `zai-glm-5-4`,
     not on DeepSeek.
   - **From now on spawn every subagent (implementer or reviewer) with
     `config_name: "deepseek"`.** That profile is `.vibe/agents/deepseek.toml`
     in this repository: a subagent pinned to `deepseek-v4-1-flash-1017`, with
     the working rules in its instructions (one ticket per child, only its own
     files committed with `SKIP_PRECOMMIT=1`, the outcome written into the
     ticket file, no expo, no push). The ticket or review task goes in the
     spawn `message`.
   - The profile was written on 2026-12-05 and passes Vibe's own profile
     loader, but the session that wrote it could not see it (profiles load
     when a session starts), so **the pinned model is not yet confirmed on a
     real child**. In the next session, check after the first spawn that the
     child's session log shows the deepseek model, not the main model; if the
     spawn answers "Unknown subagent type", run `/reload` or start a fresh
     session. To change the model later, edit `active_model` in that one file.

## What HasabXesib is
Cross-platform (iOS+Android, Expo Go-compatible) personal budget tracker. Local-first SQLite, en+ru, TMT/USD/… any ISO currency. Tabs: Home/Transactions/Budgets/Reports/Settings + FAB. Accounts+transfers, transactions (predefined+custom categories, custom never translated), monthly per-category budgets w/ 80%/100% local notifications, recurring rules w/ auto-post + skip queue, reports (donut/bars/trend), search+filters, theme (system/light/dark), app lock, daily reminder, CSV/JSON export+import, onboarding (currency picker + quick budgets).

## Verified state at d78f89f (ALL GREEN)
- `npx tsc --noEmit` clean; `npx eslint .` 0 problems; `npx jest` 11 suites / 53 tests pass; `CI=1 npx expo export --platform android` AND `--platform web` exit 0; `npx expo install --check` clean.
- ON-DEVICE verified via adb (device RZCY91BGC2P, Expo Go, exp://192.168.100.84:8081): onboarding (currency search+pick, budgets, start), accounts create (Cash 1000, Card 250), transfer Cash→Card 100 (balances 900/350 ✓), transaction add/edit/delete w/ confirm, search+filters, tabs, Settings Manage rows — all with 0 JS errors in logcat. Screenshots confirmed: calendar date-picker modal, segmented Expense/Income control, gradient balance card, reports charts.

## Hard-won runtime rules (also in AGENTS.md — keep it updated)
- NEVER use Intl.DisplayNames / Intl.supportedValuesOf at runtime (Hermes lacks them) — currency names come from static `src/domain/currencyData.ts`; Hermes-sim test in currencies.test.ts.
- No reanimated/worklets/gesture-handler (Expo Go worklets version mismatch) — removed; no victory-native/svg/skia (ADR-0005); architecture.test.ts tripwires enforce this + borderRadius⇒borderCurve + money math only in domain/money.ts.
- expo-router: NEVER `<Redirect>` from a gate that unmounts the navigator, and NEVER put `router` in effect deps (new identity per navigation → infinite replace loop). Use ref-guarded effect (StartupGate in app/_layout.tsx).
- expo-notifications: skip setNotificationChannelAsync when `Constants.appOwnership === 'expo'`; all notification calls wrapped in try/catch.
- Duplicate React keys crash visibly in dev: key chips by id, not label.
- Install only via `npm ci/install --prefer-offline --no-audit --no-fund --legacy-peer-deps --fetch-timeout=120000` in a retry loop + `npm cache verify` after failures. NEVER bare `yarn`. expo-linear-gradient installed OK. Web = dev smoke test only (metro.config.js has wasm assetExt).
- Device testing rig: `adb reverse tcp:PORT tcp:PORT`, `adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:PORT host.exp.exponent`, `adb logcat -c` before each run, `/tmp/uia.py` (elements/tap/input/swipe/shot/errors) drives the UI; screenshots via `adb exec-out screencap -p`.

## Key files
- `AGENTS.md` (conventions), `GLOSSARY.md`, `docs/adr/0001..0005`, `docs/spec-hasabxesib-v1.md`, `.scratch/hasabxesib-v1/issues/01..16-*.md` (all done), `.scratch/hasabxesib-v1/RETRO.md`.
- `app/_layout.tsx` (StartupGate), `app/(tabs)/*`, `app/{onboarding,transaction,accounts,recurring}.tsx`, `src/domain/*` (pure, tested), `src/db/*`, `src/stores/*`, `src/components/ui/*` (Screen, Card, Button, DateField, SegmentedControl, …), `src/theme/tokens.ts`.

## Walkthrough COMPLETE (2026-11-26 ~22:10, all on device RZCY91BGC2P via exp://192.168.100.84:8081, 0 JS errors in every flow)

Verified this session: tx add (expense+income), budget create/edit/delete (long-press confirm) + 80% status + 100% notification with correct interpolated body ("Health is over budget by TMT 10.00" in dumpsys notification), recurring create + skip occurrence + auto-post on reload, reports with data + month prev/next navigation (Oct = "No data", Nov = data), light theme all tabs, full RU pass, daily reminder toggle (20:00), CSV export share sheet (hasabxesib-transactions-*.csv), JSON import read path FIXED and verified in-session ("Done", Home TMT 487.66, IMPORT-MARKER) at 6e610ed/fa0b75a, **app lock with enrolled fingerprint: enabled → cold force-stop relaunch → Samsung biometric prompt → user scanned → app opened; then disabled and left OFF**. Onboarding re-run after pm-clear.

OPEN (deferred per user): JSON import restart-persistence anomaly — replaceAllData commits in-session but reverts after any runtime restart (pre-existing data persists fine; suspected expo-sqlite 58 dev-runtime connection cache / WAL). Evidence + next steps in "OPEN: JSON import on Android" section below.

## Phase 4 (user-approved): UI/UX implementation from uiux-plan.md

- Plan: `.scratch/hasabxesib-v1/uiux-plan.md` (committed 5cd97fc), direction = **"Dusk A v2"** (user picked variant A from prototype-home-variants.html; full-screen prototypes prototype-*.html, hub prototype-index.html). Ticket breakdown §d (00 Dusk tokens/hero + 01..11) published to `.scratch/hasabxesib-v1/issues/21..32-*.md` via to-tickets.
- Implement with `implement` skill, DIFFERENT subagent per ticket, model **deepseek-v4-1-flash-1017**; each ticket: device-verify with screenshots + logcat clean, gates green, commit to main, never push.
- Latest commits: 7cf6b7f (HANDOFF), fa0b75a+6e610ed (import fix), 5cd97fc (plan+prototypes), c1f2201 (balance card padding). Gates green at 7cf6b7f: tsc, eslint 0, jest 12 suites/62 tests, expo export android+web exit 0.

## Phase 5 (user-directed after reviewing device): Dusk A v2 prototype FIDELITY pass — tickets 34-41

User reviewed the device after tickets 21-33: only Home got the full Dusk redesign; the other screens still read as old v1 with small fixes. New wave brings every remaining screen to prototype fidelity — tickets `.scratch/hasabxesib-v1/issues/34..41-*.md`, one per screen (Transactions/Budgets/Reports/Settings/transaction modal/recurring/accounts/onboarding), visual spec = the matching `.scratch/hasabxesib-v1/prototype-*.html`. Implementation model per USER DIRECTIVE: **zai-glm-5-3, reasoning high** (not deepseek). Overseer verifies on device after each wave. Wave A = 34-37 (tabs) + Wave B = 38-41 (modals+onboarding), run in parallel per user.

- Ticket 34: Transactions dusk band radius 28 + month chip, search pill, refined filter groups, one grouped surface w/ hairlines — glm 5.3 child
- Ticket 35: Budgets summary gradient bar + % badge, status-colored grouped rows, chip selected state
- Ticket 36: Reports month card straddling dusk band, on-chart legend, dominant current month bar
- Ticket 37: Settings caption titles outside cards, segmented controls live-preview, import separated + warning caption
- Ticket 38: Transaction modal borderless amount hero, type-colored segments, gradient Save
- Ticket 39: Recurring grouped rule cards w/ queue, quiet sheet, frequency chips
- Ticket 40: Accounts grouped surfaces, quiet sheets
- Ticket 41: Onboarding full-bleed dusk sky
## Phase 5 progress (COMPLETE — all screens at Dusk A v2 prototype fidelity)

Wave 1 (8 glm-5.3-high children, parallel, all landed + reviewed by p5 standards/spec subagent pairs — 0 hard violations):
- t34 Transactions d846988 — dusk band r28 + month chip + count, search pill, grouped list surface w/ hairlines
- t35 Budgets 7a0ebe1 — gradient bar + % badge, status rows, chip selected state (then t35b 0dbd2da added the dusk header band + straddling summary card after user feedback that Budgets read as unchanged)
- t36 Reports cd007e7 — straddling month card, cashflow strip, bars, grouped biggest-tx (then t36b 0a860dc replaced the tick-donut with a SOLID pie per user request, added the ▲ vs-prev-month center chip, dominant bar pinned to current month)
- t37 Settings 969c540 — captions outside cards, live-preview segmented theme control, separated import + warning caption
- t38 transaction modal bd186ed — hero amount, type segments, gradient Save
- t39 Recurring 7131290 — grouped rule cards w/ queue rows, quiet sheet, frequency chips
- t40 Accounts 4256582 — grouped surfaces, tabular balances, quiet sheets
- t41 Onboarding 90e3115 — full-bleed sky hero, quiet surfaces, gradient CTA

Overseer fix batch from user feedback + p5 review (a76a740): iOS-style inset `Toggle` component (src/components/ui/Toggle.tsx) replaces both native Switches (appLock, dailyReminder); clear-X buttons on the Transactions search pill + Settings custom time input (new common.clear en+ru); danger border restored on hero amount inputs (transaction/accounts); light-theme expense segment fill per prototype (#BE123C).

Hygiene note: t34's transactions.count/countOne keys were added in t41's commit (cross-ticket i18n ownership violation — keys exist in both dicts, works, but t34 is broken in isolation). Tech debt candidates (judgement smells, deferred): shared SkyBand component + onSky palette (duplicated across 4 screens, onSkyMuted diverges 0.72 vs 0.66); monthLabel helpers triplicated (→ src/domain/dates.ts); FieldError machinery duplicated in the 3 forms; Home BudgetRing still uses the tick technique.

FONT DIRECTION — VERDICT PICKED: direction 02, Space Grotesk for display roles + Inter for body/UI text (243c94a). All full-screen prototypes were re-set in it at e5b7c81; the decision is written in `uiux-plan.md` ("Type direction — VERDICT"). **THE APP IS NOT UPDATED YET**: it sets no font family anywhere. Implementation adds `@expo-google-fonts/space-grotesk` + `@expo-google-fonts/inter` (AGENTS install ritual + expo export smoke test required; expo-font is Expo Go-safe, JS-only) plus a display/body type-token split. Mockup page kept at `.scratch/hasabxesib-v1/font-specimens.html`.

Device evidence (RZCY91BGC2P, LAN URL, 0 logcat errors in every shot): /tmp/shots/p5-01b-home.png, p5-02-transactions.png, p5-03/07-budgets*.png (band + straddle verified), p5-04/05/08-reports*.png (solid pie verified), p5-06-settings.png, sweep-01..08 (phase 4). REMAINING device items: t32 onboarding walkthrough needs pm clear (SYNTHETIC test data only — export JSON first as good practice; ask user before wiping); t29 keyboard-open proof (Note/Save reachable with keyboard up) not explicitly re-verified after the t38 restyle.

Gates at HEAD (post 0a860dc): tsc clean, eslint 0 problems, jest green (75 tests), CI=1 expo export --platform android exit 0 (web export not re-run this phase).

## Parity audit (2026-12-04, at 54b3c98) — app vs latest prototypes. NEXT STEP: v2, the user's next body of work, whose notes are in `.scratch/hasabxesib-v2/IDEAS.md` (the user starts it in a fresh session with the ask-matt flow; do not start it unprompted; all new work is v2 work and every subagent is spawned with `config_name: "deepseek"`, see "Standing rules" at the top). Still open in v1: onboarding (ticket 49) is unchecked on a phone (it needs the app data erased; ask the user first), and the colour wave. Tickets 53-57 are accepted by the user on the phone (2026-12-05)

**Phase 6 device pass, done 2026-12-05** (Expo Go on RZCY91BGC2P, bundle from `adb reverse tcp:8081`): the orchestrator checked Home, Transactions, Budgets, Reports, Settings and the Recurring list and form in dark theme with 0 errors in logcat; the user then checked the rest and reported "everything else ok", then added three more notes. Four findings, now tickets 53-56: skipping a queued date on Recurring gives no visible feedback and cannot be undone; the Transactions list touches the Filters row; the account chips on the Transaction screen have off-centre text; the note field on the three forms stays hidden behind the keyboard. Not checked: onboarding (needs the app data erased; the user has not agreed to that yet).

## Phase 6 progress (prototype parity, tickets 42-52)

**USER DECISION (2026-12-04): device testing is deferred to ONE pass at the end of Phase 6.** No phone is attached while tickets 42-52 are implemented; the user will test everything on the phone after all remaining tickets are code-complete. So: do NOT wait for a device, do NOT ask the user to plug one in, and do NOT claim device verification for any Phase 6 ticket. Keep each ticket's device checkbox unticked and add its device items to the "Phase 6 device pass" list below. Gates for a ticket = tsc + eslint + jest + `CI=1 npx expo export --platform android`.

**Phase 6 device pass (run by the user after tickets 42-52; append items as tickets complete):**
- Ticket 42: app starts in Expo Go on Android with 0 errors in logcat and the splash held until the fonts are in; screenshot showing shared pieces in Inter / Space Grotesk (Transactions empty state + Reset button; transaction modal's segmented control and date sheet). Watch: with the hero and amount-input tokens applied (tickets 44 / 50 / 51 / 52), confirm ascenders/descenders are not clipped on Android — if they are, set `includeFontPadding: false` on that Text/TextInput, not in the token.
- Ticket 43 (shared controls), dark and light: New transaction (arrows and gutter on the type switch; the date field's corners and height); Recurring (caption above the date field; bare chip icons); Accounts ("Date" inline in the field); Settings (both toggles on and off; the gradient fills the selected theme segment; the Russian "Как в системе" label fits); every tab (dock corners; the 14 gap above the home indicator); Home and Transactions (the FAB clears the dock and covers no list row).
- Ticket 49 (onboarding): step 1 dark and light (two headed cards, 20 above each head and 10 below; search glyph; Space Grotesk headline with Inter elsewhere); typing in the search (a group with no match disappears; a query matching nothing shows "No currency found"); scroll and select a currency in each group; step 2 (title, cap amounts in Space Grotesk with tabular figures, 38 badges, 1px edges); the gap below the buttons, also on a phone with a gesture bar; the sky glows at the top-right and bottom-left; Russian headings "Популярные" and "Все валюты".
- Tickets 44-48 and 50-52 (all in dark and light; each ticket file under `.scratch/hasabxesib-v1/issues/` has the full list in its "Phone pass" paragraph):
  - Home (44): the raised "TMT" in front of the balance sits at the digit tops (`HERO_CURRENCY_RAISE` may need a point or two on Android); the hero figure's ascenders and descenders are not clipped; the spent-this-month column is bottom-aligned; the last list row is not hidden by the floating button.
  - Transactions (45): all text in Inter with the title in Space Grotesk; the 38 badge and the ring around the empty-state icon; the 165deg sky band; no separator after the last row; search and filters still work.
  - Budgets (46): list first and "New budget" chips last; the summary card 18 below the band with rounded band corners; the title, figure and percents in Space Grotesk; the selected chip and the editor card; create, edit and delete a budget.
  - Reports (47): the trend card (148 tall, three gridlines with labels centred on them, area fill without seams or paint above the line, one end marker, the chip clear of the marker); the 9px trend labels are not clipped (the comma in "3,000.00" especially); the bar chart's narrower label column stays legible; the solid pie is unchanged; switch month and period.
  - Settings (48): the three export and import buttons show labels only; the toggles on and off; the gradient fills the selected theme segment; 1px card, chip and row edges; the gap between the About card and the dock; Russian labels fit.
  - Transaction screen (50): the amount figure in Space Grotesk at 46 with -1.5 tracking and nothing clipped; the note field's icon; Save and Cancel at the bottom when the form fits and scrolling with it when it does not; add, edit and delete a transaction in both languages.
  - Recurring (51): the list (38 badge, 1px edges, Space Grotesk title, 22 add glyph); the form's uppercase captions, 44-high amount figure, bare chip icons, note field with its icon; save a rule, then skip a queued date.
  - Accounts (52): the total card with the raised "TMT" and the 36 figure that shrinks on one line; the transfer form (46 figure, 12 "TMT" under it, the "≈" line, "Date" field, Cancel and Save); the note field is 50 high next to the 54-high date field (a small change if it looks wrong); create, edit and delete an account; save a transfer; Russian pill labels fit.
  - From the code review (`696c77d`): the status-bar strip on Reports, Settings and Onboarding is the page colour, with the band starting square below it; Reports and Budgets end close above the tab bar (26 and 24, no long empty run); the card, chip and field edges on Transactions and Accounts look like the other screens (1px); the floating button on Transactions has the same tinted shadow as on Home and still opens the transaction screen; the transaction screen's date field sits 26 below the note field.

- **Ticket 42 CODE COMPLETE** (fonts + design tokens; see `git log` "Ticket 42"). Gates green: tsc clean, eslint 0, jest 14 suites / 102 tests, `CI=1 npx expo export --platform android` exit 0 (the export carries exactly the six font files the app loads). Reviewed on both axes (standards + spec); findings fixed.
  - Fonts: `@expo-google-fonts/inter` 0.4.2 + `@expo-google-fonts/space-grotesk` 0.4.1 (exact pins) + `expo-splash-screen` 58.0.15. `src/theme/fonts.ts` imports each weight on its own (Inter 400/500/600/700/800 + Space Grotesk 700, ~1.8 MB) and `useAppFonts()` is called once in `app/_layout.tsx`, which calls `SplashScreen.preventAutoHideAsync()` at module scope, renders `null` until the fonts register, then `hideAsync()`. A failed load logs a warning and falls back to the system font.
  - Tokens (`src/theme/tokens.ts`): `theme.type.display.*` (16 roles, all Space Grotesk 700) and `theme.type.body.*` (Inter roles, weight taken from the matching Inter file) are complete `TextStyle`s straight from the foundation "Type roles" table — spread one, then add colour. `lineHeight` is set only where the full-screen prototype sets it (exception: `screenTitle` keeps the app's 32 ≈ the Transactions prototype's 1.05, because Transactions and Budgets already render it). Money figures carry `fontVariant: ['tabular-nums']` inside the token (hero, amount inputs, figures, row amounts, month/delta chips, and the generic `label` / `small` / `captionBudget` that carry counts and helpers). `spacing.inset` = 18; `radii.field` 18 / `card` 24 / `dock` 26 / `bandSm` 28 / `band` 36.
  - The ticket-21 size numbers moved to `theme.type.legacy.*` (value-identical rename in budgets, +not-found, recurring, accounts) so `type.body` could become the role bag. `legacy` is frozen: no new usages.
  - Shared pieces on roles: Button (15/700, ghost 15/600), SectionTitle (15/700 + 13/600), EmptyState (15/700 + 13 lh 19), SegmentedControl (15/600, 800 selected), DateField (value 15, sheet title in Space Grotesk, calendar cells on the 15px field/body roles, Today on the button role), BudgetRing (Space Grotesk 20 + Inter 10/600), ErrorBoundary and the root loading/lock labels (Space Grotesk titles, Inter body). Screens that still hard-code sizes render in the SYSTEM font until their ticket applies the roles — expected, per the ticket.
  - Tests: `tokens.test.ts` locks the role values against the table and the font map; `architecture.test.ts` fails on a `fontFamily` literal outside `src/theme/`.
  - NOT tokenized (deliberate): the backdrop-only roles (hero 46/34 behind a sheet, backdrop budget stat) — no app surface while modals stay full-height.
  - **Device items for 42 are deferred to the end-of-phase pass above (user decision):** the Expo Go start with clean logs and the screenshot of the shared pieces are listed there.
  - Install lesson (AGENTS.md updated): `npm install` failed 3× with `ETARGET … yargs@17.7.3` from a stale cached packument and its failed rollback left `node_modules` gutted; the user restored it with `--prefer-online`. Stop after one failed install; restore with `npm ci` before retrying.
- **Tickets 43 + 49 CODE COMPLETE** (night of 2026-12-04; two implementer subagents worked at the same time in this working tree, each committing only its own files). Gates on the combined tree at `e9bba97`: tsc clean, eslint 0, jest 15 suites / 109 tests, `CI=1 npx expo export --platform android` OK. Decisions made without asking the user are logged in `.scratch/hasabxesib-v1/phase6-run-notes.md`.
  - Ticket 43 `0a9e9d4` (status `e9bba97`): segmented control with a 4 gap, 46 tall, 15 arrow glyphs and labels; date field with radius 18, padding 16, 54 tall and a 15/600 tabular value (caption above on Recurring, inline label on Accounts, none on Transaction); toggle 52 x 32 with a 1 border and a 24 knob; dock radius 26, item radius 18, 22 icons, regular inactive labels, 14 margins; FAB on Home and Transactions 58, right 18, 30 glyph, 21 clear of the dock; bare 16 chip icons on Recurring; the Settings theme control now renders the shared control in a compact size (40 tall, 14 labels, gradient). Rows left open on purpose: Recurring 23 and Accounts 19/20 (the prototypes show different date field heights; one size is kept), Recurring 17 (a different control in that prototype), the badge and border rows (they belong to the per-screen tickets) and Settings 8 (the screen's own bottom padding).
  - Ticket 49 `a1d35d1` (status `5bbdc15`): step 1 splits the currency list into "Popular" (TMT, USD, EUR) and "All currencies", headed in Inter (`onboarding.currencyPopular` / `currencyAll` in en and ru; new tested `src/domain/currencyGroups.ts`); search magnifier; titles and cap amounts in Space Grotesk 700; 1px edges; footer 26 plus the safe-area floor; sky glows as clipped diagonal gradients.
- **Wave 2 CODE COMPLETE: tickets 44-48 and 50-52** (night of 2026-12-04; eight implementer subagents worked at the same time in this working tree, each owning one screen file and committing only its own files). Gates on the combined tree at `99bca4f`: tsc clean, eslint 0, jest 19 suites / 143 tests, `CI=1 npx expo export --platform android` exit 0. Decisions made without asking the user are entries 17-24 in `.scratch/hasabxesib-v1/phase6-run-notes.md`. Nothing is verified on a phone (user decision: one pass at the end of the phase).
  - Ticket 44 `6329481` Home: small currency code in front of the balance (Inter 16/600, see decision 18), spent column bottom-aligned, hero and sky spacing on the prototype's values, 89 under the list so the floating button covers no row.
  - Ticket 45 `b99aad8` Transactions: every text on the type roles, 38 badge, ring around the empty-state icon, 165deg sky band laid out from the band's measured size (`src/domain/gradient.ts`, tested), no separator after the last row.
  - Ticket 46 `c2bdd65` Budgets: the list comes first and the "New budget" chips last, the summary card sits 18 below the band instead of overlapping it, band corners, type roles (two new 12.5 roles `body.rowStatus` and `body.rowMeta`, see decision 20).
  - Ticket 47 `99bca4f` Reports: trend card on the prototype's geometry (148 tall, three gridlines, area fill, one end marker) with the geometry in a new tested module `src/domain/trendChart.ts`; bar chart plot inset 36 with a 32 label column; type roles; 1px edges. The solid pie stays (user decision). Trend labels use bare figures (decision 24).
  - Ticket 48 `d02ac0d` Settings: label-only export and import buttons, chip and row spacing on the prototype's values, 1px edges, the dock in the page flow with a 24 bottom padding (decision 19).
  - Ticket 50 `bcca1d2` Transaction screen: type roles, note field icon, amount line box, Save and Cancel pinned to the bottom when the form fits (decision 17).
  - Ticket 51 `fdba84a` Recurring: type roles, prototype spacing, 1px edges, note field icon; the "≈" converted-amount line stays (decision 21).
  - Ticket 52 `c53a66f` (status `d98d688`) Accounts: type roles, raised unit in front of the total balance (decision 23), amount block rhythm.
  - Rows every screen left unchanged on purpose (kept by user decision, a static-prototype artifact, or a colour item for the colour wave) are listed in each ticket file and in each commit message.
- **Phase 6 CODE REVIEW DONE** (one two-axis review over `806d6cf...HEAD` with two reviewer subagents: standards + spec). Gates after the fixes at `696c77d`: tsc clean, eslint 0, jest 19 suites / 144 tests, `CI=1 npx expo export --platform android` exit 0.
  - Standards: one hard violation (a literal radius in the transaction note field) and newly duplicated floating-button code, both fixed; every other item was older duplication this wave did not create (listed in `phase6-run-notes.md` under "Left for the user").
  - Spec: tickets 43, 44, 45, 49, 50, 51 and 52 met their rows. Fixed from the findings (`696c77d`, decisions 25-29 in the run notes): the status-bar strip on Reports, Settings and Onboarding now sits on the page background as in every prototype; Reports and Budgets end 26 and 24 above the tab bar instead of 96 (left over from when the dock floated over the page); Transactions and Accounts draw 1px edges as the prototypes do; the gap above the transaction screen's date field is 26 again (new `spacing.xxl` token); one shared `FloatingAddButton` (Home and Transactions). Not checked in full by the reviewer: Reports bar-chart rows 10-11, the Accounts account editor, the Recurring list rows.
  - Still open for the user (not changed, see the run notes): the Reports trend chart's lowest gridline is zero where the prototype draws it at the lowest value; trend labels are bare figures (reversible); the shared `Card`, `DateField` and `SegmentedControl` still draw hairline borders while the screens draw 1px.
- **Tickets 53-56 CODE COMPLETE** (the four findings of the Phase 6 device pass; one implementer subagent per ticket, 2026-12-05: 53, 54 and 55 at the same time on disjoint files, then 56 alone because it edits the same form files; reviewed on both axes, fixed point `d329f5e`). Gates on the combined tree at `2a41561`: tsc clean, eslint 0, jest 20 suites / 165 tests. The Android export was NOT run (user decision: the user runs Expo and checks on the phone). Decisions 30-34 are in `phase6-run-notes.md`; each ticket file has the implementer's Outcome section.
  - Ticket 53 `cb00d1e` Recurring: a skipped date stays in the rule's queue, marked "Skipped" in the secondary colour with an "Undo" link; Undo removes the date from the rule's skipped dates, so it is due again; the "Next" line shows the first date that is not skipped. New domain functions `upcomingQueue`, `nextUnskippedDueDate` and `unskipOccurrence` (tested), a mirror store action `unskipRecurringOccurrence`, and `recurring.undo` in en and ru. Skip and undo do not move the stored `nextDueDate`; the screen derives the "Next" line instead, so auto-post is unchanged. A date skipped for today leaves the queue once the day is over (the queue starts after today).
  - Ticket 54 `c211262` Transactions: the list starts 14 below the Filters row, or below the open filter area, through a new `spacing.stack` token (14, "the gap between a screen's stacked rows"), which also replaces the screen's other three 14 margins (same value, nothing moved). The ticket's 14 was built; note that the prototype puts 18 above its list and 14 between its chip rows. If 18 reads better on the phone, it is a one-token change (`spacing.inset`) on the first date header.
  - Ticket 55 `a48797e` Transaction screen: the account chips no longer carry the category chips' 7-unit dot gap, so their text is centred; chip sizes and category chips are unchanged.
  - Ticket 56 `2a41561`, every input above the keyboard: **USER DECISION (2026-12-05): all inputs, not only the note field.** One shared hook, `src/hooks/useKeepFocusedInputAboveKeyboard.ts` (the offset maths is unit-tested), scrolls the focused input 8 above the keyboard by the minimum needed, on the keyboard event and on focus (so moving from the amount to the note while the keyboard is open also works). It is wired to every input in a scroll container: transaction (amount, note), recurring (amount, note), Accounts (account name, opening balance, transfer amount, transfer note), the Budgets editor (cap), Settings (reminder time), Onboarding step 2 (caps) and the Transactions search. `Screen` has an optional `scrollRef` prop. Budgets and Onboarding step 2 now pad their scroll container under the keyboard (`useKeyboardInset`), as the forms already did. Not wired: the Onboarding step-1 currency search, which sits in the fixed header above the list, out of the keyboard's reach.
  - **Phone pass by the user (2026-12-05, Expo Go on Android):** tickets 53, 54 and 55 accepted ("other issues was fixed, i am okay with them"). Ticket 56 came up short: the note input moved up but showed only its top border.
  - Ticket 56 fix `6047f49`: the first cause was timing (a scroll issued while Android was still shrinking the window is clamped), so the hook re-measures after each scroll (after 120 ms, then 300 ms; three scrolls at most) and scrolls again while the input is still covered; a new keyboard event, a new focus, the keyboard hiding or unmount cancels the pending corrections. That did not close it on the phone, so a temporary development log printed the measured frames, and the log gave two more causes, both fixed the same day:
    - `f5965fb`: the focused TextInput inside a bordered field measures only its text line (19.8 of the 54 field), so the hook stopped when the text cleared the keyboard. The handler now takes the visible field (`onInputFocus(fieldRef.current)`); the hook measures that in both paths and falls back to the focused input for an input that is its own field (the amount hero).
    - `df4bee5`: React Native reports the Android keyboard's `screenY` from the top of the screen while `measureInWindow` counts from the top of the app window, which starts below the status bar on the test phone (about 35), so the field was placed that much too low. `keyboardTopInWindow` (`src/hooks/useKeyboardInset.ts`) moves the edge into window coordinates; both keyboard hooks use it, and iOS is unchanged.
    - **USER ACCEPTED ticket 56 on the phone (2026-12-05, "now it is working properly") for the transaction form's note field**; the other wired screens were not individually reported. The temporary log is removed.
  - Ticket 57 `b3a2e56` and `cc934c5`, the reminder time picker (a phone finding of the user: the custom time field accepted letters, opened the keyboard, and its clear button sat below it): the text field, its clear button, the hint and Settings' keyboard wiring are gone. The "Custom" chip opens a sheet in the calendar sheet's style with two wheels, hours 00-23 and minutes 00-59 in 24-hour time, built from a FlatList with snapping (`src/components/ui/TimePicker.tsx`); no new dependency. Cancel and the Android back button change nothing; OK saves "HH:MM" through the existing `applyReminderTime`, and the chip then shows the picked time. The pure parts (lists, "HH:MM" formatting, the "H:MM" parse) are in `src/domain/timeOfDay.ts` with tests. New strings: `common.ok`, `settings.reminderTimePickerTitle`, `settings.reminderHours`, `settings.reminderMinutes`; `settings.reminderTimeHint` is removed from both dictionaries. **Accepted by the user on the phone (2026-12-05, "57 - time is okay").**
  - Ticket 58 `da1f773` and `d256615`, the comparison chip inside the pie (a phone finding of the user: the "80% vs Nov" chip sat on the pie's border): each centre row of the Reports pie (total, caption, comparison chip) is limited to the widest shape that fits in the hole's circle at the row's own place. Two tested helpers in `src/domain/pie.ts` (`circleWidthAt`, `pieCenterRowWidths`); the screen reads the three text roles' natural line heights from hidden single-line probes (the visible rows scale their font to the limit, so they cannot measure themselves) and draws the centre once the limits exist. With the old hole (inset 32, radius 52) the chip's place allowed only 68.5 on Android, so "▲ 125% vs Dec" and every Russian chip text ended in an ellipsis; the orchestrator then set `PIE_HOLE_INSET` to 20 (hole 128 wide, coloured ring 20 thick instead of 32), because the prototype's centre is about 134 wide. The chip may now be 103.8 wide and the figure 109.7: every chip text fits (the longest Russian form at 0.78 of its size, about 8.6 px) and six-digit totals fit; totals of nine or more digits still truncate. Gates at `d256615`: tsc clean, eslint 0, jest 21 suites / 206 tests. The orchestrator read the diff; there was no second reviewer, and nothing of ticket 58 is checked on a phone.
  - Review: Standards found no hard violations. Spec verified every row of 53, 54 and 55 and the wiring of 56. Judgement calls left as follow-ups, not changed: the keyboard listener and settle timer now exist in both `useKeyboardInset` and the new hook (a candidate is one keyboard hook returning the inset and the focus handler); `skipRecurringOccurrence` and `unskipRecurringOccurrence` are the same shape in the store; the hook's 8-point gap is a named constant, not a spacing token. Nothing scrolls a form back after the keyboard closes: the padding goes and the scroll view clamps, so a long form may stay scrolled until the user scrolls it. A second review (the 56 fix and ticket 57, `2a41561...cc934c5`) found no hard violations and no bugs; its one real finding, OK pressed while a wheel was still settling saved the release-point value, is fixed in `cc934c5`. Left as judgement calls: the time sheet copies the calendar sheet's shell and footer buttons (a shared `Sheet` piece is the candidate), and the sheet's 24 and 16 are literals, as in `DateField`.
  - **Phone check for the user:**
    - Accepted on 2026-12-05: the Recurring skip and undo, the gap under the Transactions Filters row, the account chip text, the reminder time picker (ticket 57), and the keyboard scroll for the transaction form's note field (ticket 56).
    - Not checked yet: ticket 58. Reports on a month whose previous month has spending, so the chip shows: the chip's ends keep a gap to the slices and no centre text ends in an ellipsis, in both themes and languages. The coloured ring is now 20 thick instead of 32: that is the look to judge (one constant, `PIE_HOLE_INSET` in `app/(tabs)/reports.tsx`). Open the Reports tab cold: the centre appears a frame or two after the pie.
    - Not individually reported for ticket 56 (the same hook): the keyboard on the recurring, account, transfer, budget and Onboarding step-2 forms and the Transactions search. If an input there stays partly hidden, the three causes above are documented in the ticket file.

After Phase 5 the prototypes moved on (type direction 02, e5b7c81) and the Reports pie was reworked in the app (2e744d3, 55f9490, 54b3c98). A fresh audit compared every screen with its latest prototype on layout, type and spacing: `.scratch/hasabxesib-v1/parity-audit.md` (index, totals, cross-screen themes, decisions) plus one row-by-row report per screen in `.scratch/hasabxesib-v1/parity/*.md`. Totals: 422 elements checked, 247 match, 175 differ (21 high, 77 medium, 77 low visibility).

Main findings:
1. Fonts are absent everywhere (24 rows). Needs the two @expo-google-fonts packages and a display/body type-token split.
2. Transaction, recurring and accounts open as full-height modals that swap the list out for the form; the prototypes show a bottom sheet with the form stacked below the list.
3. Shared controls differ from the prototypes: SegmentedControl, DateField, Toggle, the tab dock, the floating action button, the CategoryIcon chip badge.
4. Screen-level gaps: Budgets (section order, summary-card overlap), Reports (ring geometry, trend card), Onboarding (currency grouping), Home (currency prefix, spent column), Transactions (extra Filters row), Settings (data-button icons).
5. Spacing and radius values are mostly untokenized (only `spacing.md` is used; 18 is a literal in 40+ places).

Colors were out of scope, but four dark-theme tokens, the floating button fill and the dock shadow differ from the prototypes.

USER DECISIONS (2026-12-04, recorded in parity-audit.md): display weight 700; KEEP the full-height transaction, recurring and accounts screens for now (a bottom-sheet presentation is a later candidate); KEEP the app-only elements; colors are a separate wave. Open question resolved: the Reports solid pie STAYS (user decision; the prototype's thin dashed ring is not adopted). Tickets 42-52 are published in `.scratch/hasabxesib-v1/issues/` (breakdown approved 2026-12-04): 42 fonts + design tokens (the frontier), 43 shared controls (blocked by 42), 44-52 one per screen (blocked by 42 and 43; 49 Onboarding by 42 only). Work each with `/implement` in a fresh session, with device screenshots as proof. The audit changed no app code, and the gates were not re-run.

## Phase 4 progress (OVERSEER session dusk-overseer-glm53 drove tickets 21-33; main session spawned the deepseek children on its behalf — overseer is depth-limited and cannot start_session)

- **Ticket 21 DONE** (25fb4eb tokens v2 + contrast test, 51a7ae2 Button shadows.button + tripwire, db617ae floating TabDock; dock verified on device in dark, /tmp/shots/91-dock-dark.png). Two-axis code-review since d6da507: 0 hard violations; findings fixed by overseer in **fb69baa** — dock shadow token-sourced as `shadows.dock` (boxShadow string, cross-platform; dead `shadows.card` + legacy tab tint config removed; static label styles → StyleSheet; Shadow type extracted; contrast test now asserts against `surface` not `tabBarBackground`). Gates green at fb69baa (tsc, eslint 0, jest 13 suites/69 tests). REMAINING for 21: one LIGHT-theme dock screenshot — folded into the post-t22 on-device UI check (t22 captures Home light+dark which shows the dock).
- **Ticket 22 DONE** (487d6d3): Dusk hero (sky gradient, greeting + i18n en/ru, 900ms count-up balance, netInMonth selector + tests, BudgetRing, grouped rows). Note: count-up re-runs when the balance changes (not strictly once-on-mount — deliberate, no loop); minor shared-file creep (Screen background prop, ThemedStatusBar, formatAmount/timeOfDayBucket + tests) accepted as hero supports.
- **Ticket 25 DONE** (b41c4d5): Transactions month reset chip = "All months" (existing transactions.allMonths), TYPE vs MONTH labeled groups, double "All" gone. Deferred to t27: category/account chip rows still unlabeled/unstyled vs the labeled type/month groups.
- **Ticket 30 DONE** (3ac738c): donut legend (dot+name+%), trend axis labels, chart a11y summaries (en/ru). Note: spoken trend summary reports lowest SPENDING month (documented in-code), axis label = scale max + 0 baseline — deliberate.
- **Ticket 32 DONE** (4a10580): onboarding step indicator, welcomeBody on step 1, Back on step 2. NOTE: Skip button REMOVED rather than relabeled (plan §b explicitly allowed dropping it; ticket text said clarify). Device walkthrough of onboarding still pending (needs fresh state — do at final phase via pm clear, AFTER exporting a JSON backup).
- **Wave-1 review fixes by overseer** (ac389d6): aurora opacity 0.40→0.35 per plan §f ≤0.35; TrendChart scaleMax prop removes duplicated scale computation (axis label vs drawn line). Known smells left as debt: BudgetRing re-implements donut tick math (extract before a 3rd chart); GroupHeader ~ SectionTitle duplicate; deltaBackground appends hex alpha inline.
- **On-device UI sweep by overseer (device RZCY91BGC2P, LAN URL, 0 logcat errors)**: /tmp/shots/sweep-01-home-dark.png (Dusk hero dark ✓ incl. floating dock), sweep-02-settings-light.png, sweep-03-home-light.png (hero light ✓ + t21 light dock ✓ — closes t21's remaining light shot), sweep-04/05-transactions* (chips ✓), sweep-06/07-reports* (legend + axis labels ✓), sweep-08-restored-dark.png (theme restored to dark). Gates green at ac389d6: tsc, eslint 0, jest 13 suites/75 tests.
- **Ticket 24 DONE** (690b35e): Transactions FlashList paddingBottom 96 + FAB a11y label (existing transactions.add key); reviewed clean, no findings. **Ticket 23 DONE** (3182f58): shared `tabularNums` TextStyle (src/components/ui/tabular.ts) spread into every amount Text across all screens + modals (incl. donut centre, trend axis, accounts balances); reviewed clean — mechanical, no logic changes; gates green (tsc, eslint 0, jest 75). **Ticket 26 IN PROGRESS**: deepseek child t26-chips-press-a11y (hit targets ≥44pt via hitSlop, pressed feedback, a11y roles/labels/states across all screens). After it: parallel wave 27/28/29/31, then 33.

## Open threads / next steps
1. UI overhaul just landed (d78f89f) — user wants to keep pushing design quality; walk every screen on device again after any change and screenshot. Wayfinder map for the UI/UX effort: `.scratch/hasabxesib-v1/issues/17-wayfinder-map-ui-ux.md` (+ tickets 18-20; user-reported: double "All" chips on Transactions = ticket 19).
2. Walkthrough progress at ac07c2e (device RZCY91BGC2P, Expo Go, **use LAN URL exp://192.168.100.84:8081 — 127.0.0.1 bundle cache was stale/broken**): DONE on device — tx add (7x, incl. income), budget create/edit/delete + 80% "Close to limit" status + 100% notification "Budget exceeded / Health is over budget by TMT 10.00" (verified in dumpsys notification), recurring rule create + skip occurrence + auto-post on reload (Netflix -30 posted, balance 2955→2925), reports with data (donut/bars/trend), light theme, full RU pass, app lock gate (system biometric prompt on launch, 0 errors). Fixes committed at ac07c2e: `{limit}` placeholder on Budgets rows, home/Budgets "spent this month" now counts ALL month expenses (was budgeted-only; new `spentInMonth` + tests), `{amount}` placeholder in budget alert bodies, `{version}` in Settings About (found by full-codebase param scan — 0 mismatches remain). jest 55 tests green.
3. **INCIDENT 2026-11-26 ~20:40:** testing app lock turned lockEnabled ON; device credential (PIN/pattern, unknown to us) blocked re-entry → ran `adb shell pm clear host.exp.exponent` to regain access. **This wiped all on-device test data** (SQLite lives only in Expo Go's sandbox; nothing was exported first — my mistake, should have exported JSON backup before enabling lock). User then enrolled their fingerprint ("i had put my fingerprint"), so app lock IS now properly testable via fingerprint. After the wipe: onboarding re-run (TMT, budgets skipped), 0 errors.
4. REMAINING walkthrough: recreate accounts+tx (for export test), daily reminder toggle, CSV/JSON export + JSON import via DocumentPicker, reports month nav, app lock with fingerprint (enable → relaunch → scan → in; then DISABLE lock at the end so future sessions aren't locked out), final full-screen screenshot sweep. Then `npx tsc --noEmit && npx eslint . && npx jest` + `CI=1 npx expo export --platform android`.
5. DONE: sub-session `home-balance-card-padding` (mistral-medium-latest, user-delegated) — added `padding: theme.spacing.lg` to the Home balance card, committed `c1f2201`, verified on device (shot 62-home-now.png), all gates green.
5b. NEW detached planning session `uiux-plan-glm53` (session 924c848b, model zai-glm-5-3, reasoning high, skill ui-ux-pro-max) is producing a UI/UX improvement PLAN at `.scratch/hasabxesib-v1/uiux-plan.md` (plan only, no code changes, no adb). USER DIRECTIVE: after current walkthrough tasks finish, break that plan into tickets via the `to-tickets` skill and implement with the `implement` skill using DIFFERENT subagents per ticket, implementation model = deepseek-v4-1-flash-1017. Do not start implementation yet.
6. Known accepted deviations: hand-rolled charts (ADR-0005), form duplication transaction/recurring, `Money = number` unbranded.
7. If output tokens approach ~300k, start a fresh session and hand off via this file (that's what this file is for).
8. v2 candidates (only if user asks): per-account currencies, web target, cloud sync. Deferred UI candidates (user, 2026-12-04): a bottom-sheet presentation for the transaction, recurring and accounts screens (full-height screens are kept for now); color alignment with the prototypes (four dark-theme tokens, floating button fill, dock shadow). Open question for user: none blocking; the double-"All" chips fix default (ticket 19 option 1) proceeds unless vetoed.
9. Phase 6 (prototype parity, tickets 42-52, then the device-pass fixes 53-58) is CODE COMPLETE and reviewed (42-52 at `696c77d`, 53-56 at `2a41561`, the 56 fixes and 57 up to `df4bee5`; 58 at `d256615` was read by the orchestrator only). Tickets 44-48 and 50-52 were checked on the phone in the Phase 6 device pass (dark theme); tickets 53-57 were accepted by the user on 2026-12-05. Not checked on a phone: onboarding (49) and ticket 58. The Android export has not been run since `696c77d` (the user runs Expo).
10. **Development build.** `expo-dev-client` 58.0.22 is installed (exact pin, `56f5925`, with the AGENTS.md install flags; a plain `npm install` fails on this tree with ERESOLVE). Expo Go warns that push notifications are unavailable and that expo-notifications is not fully supported; the app uses local notifications only (the budget 80% and 100% alerts and the daily reminder), which stay available in Expo Go, and in Expo Go the notification channel setup is skipped (`androidChannelSetup`, AGENTS.md). To run in a development build: `npx expo run:android --device` (this Mac has the Android SDK and JDK 17; the first build downloads Gradle and native packages), then `npx expo start --dev-client` for later runs. In a development build the channel setup runs for real, so the budget alerts and the daily reminder should be checked there. Not run after the install: the Android export smoke test. A development build is also the place to re-check the JSON import restart anomaly below, which may be Expo Go only. Follow-ups the review left open are in `.scratch/hasabxesib-v1/phase6-run-notes.md` under "Left for the user": the Reports trend gridline and labels, 1px borders on the shared Card / DateField / SegmentedControl, mixed date-field heights on Recurring and Accounts, and older duplication (form error reset, reminder scheduling, Budgets status colours, the sky band copied across six screens). The colour wave (four dark-theme colours, floating button gradient, dock shadow, true minus sign) is still to be specified.

## OPEN: JSON import on Android — read fixed, restart-persistence anomaly remains (2026-11-26 ~22:00, device RZCY91BGC2P)

Fix committed at `6e610ed` (read path only): `copyToCacheDirectory: false` keeps the SAF `content://` uri; legacy `readAsStringAsync` reads content URIs via ContentResolver under the SAF grant — this BYPASSES Expo Go's `FilePermissionService`, which denies reads of the DocumentPicker cache copy (the "isn't readable" / "Missing 'READ' permission" errors). NOTE: `base64: true` is web-only in expo-document-picker 58.0.5 (the Android Kotlin module ignores the option, iOS too) — on Android the working path is the content:// fallback, not base64; the commit message overstates the base64 role.

**What works on device now (verified, 0 JS errors in logcat):** Settings → Import JSON backup → pick `hasab-backup-test.json` → APPLY → "Done" alert → Home shows total balance **TMT 487.66**, account "Imported Wallet", "Spent this month: TMT 12.34 · Imported Cat", Transactions lists "Imported Cat · IMPORT-MARKER -TMT 12.34". In-session the import is fully correct. Evidence: /tmp/shots/imp-14-done.png, imp-15-after-back.png (Home 487.66), imp-21-done4.png.

**What does NOT work:** the imported data does not survive an app restart. After BACK-exit, relaunch, or even `am force-stop` + fresh-process relaunch, Home shows the PRE-import data again (TMT 3,125.00 / +2000 / -60 / -40 / -25). Reproduced 3× (reloaded runtime, same-process relaunch, fresh-process cold start). Evidence: imp-16-relaunch.png, imp-18-after-forcestop.png, imp-23-final-home.png.

**Analysis (not resolved):** pre-existing data persists across restarts fine, so the DB file is stable and normal writes historically reach disk. The import's `replaceAllData` (`withTransactionSync` BEGIN/DELETE/INSERT/COMMIT) commits in-session (same-connection reads see it, `reload()` shows it) but is gone after any new runtime — as if the commit lands in a runtime-scoped snapshot (expo-sqlite 58 has a serialized/in-memory "fast refresh" handoff and a cross-runtime connection cache, `deserializeDatabase` / `findCachedDatabase` in SQLiteModule.kt), or the WAL never gets checkpointed/recovered the way we'd expect. This affects only Expo Go dev runtimes as far as we can tell; import-specific vs any-write-today was NOT tested (import test budget exhausted per user directive).

**Next steps for whoever picks this up:**
1. Test whether ANY write today survives restart (e.g. add a normal transaction, force-stop, relaunch). If nothing persists, the dev environment/DB file changed (dev server restarted ~21:32 → new manifest id `6cab7aa6-…` — check whether expo-sqlite's dir tracks the manifest id).
2. Retry import on a cold-started runtime and immediately export JSON backup to /sdcard, pull it via adb, and diff against expected — decouples "file content" from "app UI state".
3. If still stuck, test in a dev build — the serialized-handoff path is dev-only.
Success criteria (Done + 487.66 + IMPORT-MARKER) remain UNMET across restart; treat import as NOT verified end-to-end.

## Session handoff 2026-11-26 ~22:30 (main session context full)

Main session stops here; repo clean at d6da507. Phase 4 (Dusk A v2 implementation, tickets 21-33) is owned by the OVERSEER session `dusk-overseer-glm53` (6cb2deab, glm 5.3 high) which spawns deepseek-v4-1-flash-1017 children per ticket. Note: a direct deepseek child t21-tokens-v2-chrome (e17f10e2) was started by main and then STOPPED BY THE USER before committing — working tree was clean, nothing lost; ticket 21 is still open, overseer should re-spawn it. Device rig unchanged (LAN URL exp://192.168.100.84:8081, app lock OFF, reminder ON, /tmp/uia.py + /tmp/addtx.py, screenshots /tmp/shots). OPEN issues: JSON import restart-persistence anomaly (see section above). Never push.

## Ticket 21 status (2026-11-26 ~22:35)

Ticket 21 (tokens v2 + tab dock + Button shadow) CODE COMPLETE and committed: 25fb4eb (tokens+contrast test), 51a7ae2 (Button shadows.button + architecture tripwire), db617ae (floating TabDock in app/(tabs)/_layout.tsx). Gates green at db617ae: tsc, eslint, jest 13 suites/69 tests, expo export android exit 0. Device-verified dark theme: /tmp/shots/91-dock-dark.png shows the dock + active pill, 0 logcat errors. Remaining for 21: light-theme on-device screenshot (token values already unit-tested in src/theme/__tests__/tokens.test.ts). Next frontier: tickets 22, 23, 24, 25, 26, 30, 32 (21 done). Overseer dusk-overseer-glm53 (6cb2deab) owns spawning deepseek children from here.

## v2 (the user's next body of work, noted 2026-12-05)

Notes only, in `.scratch/hasabxesib-v2/IDEAS.md`: managing categories under
Settings, a Settings button that removes all transactions after saving a
backup on the device and telling the user (transactions only; categories and
budgets stay), and two interactive Reports charts (both keep the latest months when
an earlier month is selected; "Income vs expenses" shows four months at a time
and scrolls sideways, with a value shown on a pressed bar; "Spending trend"
shows values while a finger moves along it); a Reports pie that answers a
press (the pressed slice is highlighted with its category and amount; the pie
grows by at least 30%, and the category's name is shown outside the pie next
to the pressed slice with its amount inside); and an app icon of the app's
own. The user will start v2 in a fresh
session with the ask-matt flow (grill, prototypes, spec, tickets). The
orchestrator's proposal, for the user to confirm there: v2 is the name of the
next body of work in the same app and repository, with its planning in the
`.scratch/hasabxesib-v2/` folder.

**USER DECISION (2026-12-05): from now on all new work is v2 work.** Anything
new the user asks for is added to `.scratch/hasabxesib-v2/IDEAS.md` and built
as v2; v1 gets only fixes. Every subagent of v2 (and of any v1 fix) runs on
DeepSeek v4.1 flash with max thinking: spawn it with `config_name: "deepseek"`
(see "Standing rules" at the top of this file).

## v2 BUILT — code complete at `2b64109` (2026-12-05); the user's phone pass is the open item

Spec `.scratch/hasabxesib-v2/SPEC.md`, tickets `00..09` in
`.scratch/hasabxesib-v2/issues/` (each with an Outcome), review reports and
their Resolution in `.scratch/hasabxesib-v2/review/`. Twenty commits on `main`
since `d991deb` (the v1 end), never pushed. Checks on the final tree, run by the
orchestrator: `npx tsc --noEmit`, `npx eslint .`, `npx jest` (28 suites, 320
tests), `CI=1 npx expo export --platform android` and `--platform web` — all
green. Review fixed point for the next review: `2b64109`.

**What v2 is (the user's decisions).**
- **Categories** (`app/categories.tsx`, Settings → Manage → Categories, a modal
  like Accounts): every category's name, icon and colour are editable; renaming
  a predefined one makes it custom (no translation); deleting moves its
  transactions and recurring rules to a same-type category and deletes its
  budget; the last category of a type stays.
- **Reports**: the charts end at the current month; the selector drives the
  bar chart, the trend and the pie. Bar chart: four months visible, twelve in a
  horizontal scroll, a tap shows the value. Trend: scrubbing with a snapping
  marker and a readout chip. Pie (ticket 06): 224 wide, tap-to-select (the
  slice pulls out 8, the others fade to 45%), the name in a pill outside, the
  amount and share inside, an "Other" slice beyond five, list rows highlight
  both ways.
- **Remove all transactions** (ticket 03): transactions and transfers removed
  after a local JSON backup in the app's documents folder (latest only),
  "Restore last backup" and "Share a copy" rows, budget-alert record cleared.
- **The app icon** (ticket 07, the user's pick **C3** after seeing the
  prototype page `.scratch/hasabxesib-v2/prototypes/icon-candidates.html`): the
  ring sector 15°–255°, radii 16/27, gradient indigo → violet → pink on the
  Dusk navy `#0F172A`, and a **grey credit card** (`#94A3B8`, 27×17, corner
  3) at radius 22 / 315°, turned 45° to the left, its stripe cut out. All six
  images in `assets/` are rendered from one drawing by
  `.scratch/hasabxesib-v2/tools/app-icon.mts` (`node` it; 92 pixel checks) —
  **the splash icon included**, as the user asked. The earlier pick (a dollar
  sign) is kept on the page as C1.
- **The splash** (ticket 09): a JS splash view on the navy with the splash icon
  and the phrase **"Every penny counts." / «Копейка рубль бережёт»** once the
  fonts are loaded; the app appears when the fonts are ready and 1200 ms have
  passed (`SPLASH_HOLD_MS` in `src/domain/splash.ts`).
- **Ship** (ticket 08): version 2.0.0; the splash background navy set in the
  `expo-splash-screen` config plugin (SDK 58 reads no top-level `splash` key);
  the icon at 48 on the About card.

**Open for the user — one phone pass** (the steps are in each ticket's
Outcome): the launcher icon and the themed icon (a development or release build,
not Expo Go), the splash in both languages and themes (including a failed font
load: the app appears after the same delay in the system font), the About
card, Categories add/edit/delete, remove-all with its backup, restore and
share, the bar chart's tap and scroll, the trend scrub, the pie at every angle.
Judgement calls to confirm or change: the top-categories list shows five rows
(ticket 06); the monochrome icon layer is drawn at 1.32, so a circular themed
mask may clip its tips (ticket 07, one constant).

**Deferred by the review** (`.scratch/hasabxesib-v2/review/`): the About
card's version fallback `'2.0.0'` (the v1 pattern); spacing literals that have
no token of their value (12, 20, 7, 13, 10, 6, 48, 50, 44, −10 — listed in
`standards.md`); the CSV share-sheet title `'HasabXesib CSV'`.

**Lessons of this session (for the next orchestrator).**
- Commit with an explicit pathspec and `SKIP_PRECOMMIT=1` while children are
  mid-flight (`git commit -m msg -- <paths>`): a plain `git commit` swept
  ticket 04's staged files into the planning commit `ccb2f9b` (mislabelled, not
  lost), and the hook's type check fails on a child's half-written file. Run
  the full checks on the combined tree at the end of each wave.
- A child whose connection drops ("Server disconnected", "ReadError") keeps
  its working-tree edits: `send_message` to the same child resumes it from
  there; a fresh child is only needed when it wrote nothing.
- The deepseek profile is confirmed: `agents.list` shows `config_name`
  `deepseek` for every child, and `~/.vibe/logs/vibe.log` has no "is not
  available — running" fallback since 2026-12-04.
- Reviewers: ten-minute cap (interrupt and take what they wrote). A fixer
  over twelve small findings across many files took about 40 minutes with one
  connection drop; the user prefers short waits with a status check every 30
  seconds, and a stop-and-commit after five minutes without progress.
