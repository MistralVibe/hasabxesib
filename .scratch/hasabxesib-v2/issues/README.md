# v2 tickets: order, lanes and waves

Spec: `../SPEC.md`. Tracker: these files. A ticket is worked by one DeepSeek
subagent (`config_name: "deepseek"`) in the shared working tree, committing
only its own files with `SKIP_PRECOMMIT=1`; the orchestrator runs the full
checks on the combined tree after each wave and never pushes. The user does
one phone pass at the end (nothing is claimed as phone-verified).

## Lanes (why the edges are what they are)

Several tickets edit the same file, so they run one after another; tickets on
different files run at the same time.

| Lane | Files | Tickets, in order |
| --- | --- | --- |
| Strings | `src/i18n/en.ts`, `src/i18n/ru.ts` | 00 (then nobody edits the dictionaries) |
| Data | `src/db/repositories.ts`, `src/stores/useDataStore.ts` | 01 → 03 |
| Reports | `app/(tabs)/reports.tsx` | 02 → 04 → 06 |
| Settings | `app/(tabs)/settings.tsx` | 03 → 05 → 08 |
| Icon | `assets/*.png`, `.scratch/hasabxesib-v2/tools/` | 07 (the user picked the look on 2026-12-05) |
| Splash | `app/_layout.tsx`, the two dictionaries (one key) | 09 (after 07) |
| Ship | `app.json` (version, splash background), `settings.tsx` About card | 08 |

## Waves

| Wave | Tickets | Why |
| --- | --- | --- |
| 1 | 00, 01 | frontier: no blockers |
| 2 | 02, 03 | 02 needs 00's strings; 03 needs 00 and 01's files |
| 3 | 04, 05, 07 | 04 follows 02 on the Reports file; 05 follows 01 and 03; 07 after the user's pick |
| 4 | 06, 09 | 06 follows 04 on the Reports file; 09 follows 07 |
| 5 | 08 | last: the Settings file and the app configuration |

## Review

After the last wave: one standards reviewer and one spec reviewer over the
whole v2 diff (from `d991deb`, the last v1 commit), findings fixed by one
implementer, then the full checks and the handoff update.
