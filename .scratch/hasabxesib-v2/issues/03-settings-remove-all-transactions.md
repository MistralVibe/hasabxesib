# 03: Settings: remove all transactions after saving a local backup, and restore it

**What to build:** Settings' Data group gets "Remove all transactions". Tapping
it asks for one confirmation that says how many transactions and how many
transfers will be removed and names the backup file that is saved first. On
confirmation the app writes a backup into its own documents folder, and only
then removes every transaction and every transfer. Accounts (with their
opening balances), categories, budgets and recurring rules stay. When it is
done, the app says so with the same counts and the file's name, and offers to
share a copy of the file. If the backup cannot be written, nothing is removed
and the app says so. The Data group also gets "Restore last backup", shown once
a backup exists, which restores it after a confirmation.

The behaviour, decided with the user:

- **Scope.** Every transaction of every account and every transfer between
  accounts. Balances return to the opening balances. Recurring rules stay
  active and keep posting on their next due dates.
- **The backup** uses the existing JSON backup format (the same serialisation
  the "Export JSON backup" button uses, with the current time as the export
  time). It is written to the app's documents folder (the file system's
  documents path, not the cache the exports use) under a name built from the
  local date and time, `hasabxesib-backup-YYYY-MM-DD-HHmm.json` (for example
  `hasabxesib-backup-2026-12-05-1430.json`). Only the latest backup is kept:
  once the new file is written, older files in that folder with that name
  pattern are deleted.
- **Order and failure.** The counts are read, the file is written and checked,
  and only then is everything removed in one database transaction. Any failure
  while writing the file stops the sequence before anything is removed. The
  store refreshes its lists afterwards, and the record of budget alerts already
  fired is cleared (the settings key that stores them is set to an empty map),
  so the 80% and 100% alerts can fire again for new spending in the current
  month.
- **Messages** (strings from ticket 00; do not edit the dictionaries):
  - The confirmation: title `settings.removeAllTitle`, body
    `settings.removeAllBody` with `{transactions}` as the transaction count
    text (`transactions.count` / `transactions.countOne`), `{transfers}` as
    `settings.transferCount` / `transferCountOne`, and `{file}` as the file's
    name; buttons Cancel and `settings.removeAllConfirm`.
  - Done: title `settings.removeAllDoneTitle`, body `settings.removeAllDoneBody`
    with the same values; buttons `settings.shareCopy` (opens the share sheet
    on the file, as the exports do; if sharing is unavailable the button is
    omitted) and OK.
  - Failure: the error title with `settings.removeAllFailed`.
  - Restore: the row's caption is `settings.restoreBackupBody` with the
    backup's date and time formatted with the app's existing formatters; its
    confirmation uses `settings.restoreConfirmTitle` and
    `settings.restoreConfirmBody` with the same date; the restore replaces all
    data exactly as the JSON import does (the same parsing and validation, the
    same replacement), and its done message is the import's
    (`settings.importDoneTitle` and `importDoneBody`).
- **The rows.** "Remove all transactions" is drawn in the danger colour like
    the app's other destructive actions, under the import row. "Restore last
    backup" appears under it only when a backup file exists in the documents
    folder; the screen checks when it opens and after a removal or a restore.
    While a removal or a restore is running, the rows do not answer.
- **iOS.** The app's documents folder becomes visible in the Files app: the
  two standard keys that turn on file sharing and opening documents in place
  are added to the iOS information property list in the app configuration.
- **Pure and tested.** The backup file name (from a date, in local time), the
  check that a name is a backup's, the date parsed back from a name, and which
  files are outdated once a new one exists, live in a new pure domain module
  with tests, in the style of the export tests.
- **The service layer** owns the sequence (read the counts, write the file,
  remove, refresh) and reports the outcome; the store exposes it as an action
  and the Settings screen calls that action. The existing export and import
  functions are not changed in behaviour.

**Known risk for the phone pass.** In Expo Go the JSON import's bulk write has
been seen to revert after the app is closed and reopened (v1 handoff). This
removal is a bulk write of the same kind: the phone pass must include closing
and reopening the app after a removal.

**Blocked by:** 00 (its strings), 01 (it edits the same repository and store
files).

**Status:** code complete (2026-12-05). Open items: every behaviour that needs
a device is phone-only (jest has no database or file-system seam, per the spec's
testing decisions) — the file write/read-back/delete, the SQL delete, the share
sheet, the restore row and the restore itself. The two iOS keys take effect in a
build, not in Expo Go. Nothing below is claimed as phone-verified.

Checks at commit: `npx tsc --noEmit` clean, `npx eslint` clean on the six
changed source files, `npx jest src/domain/__tests__/backupFiles.test.ts` 17/17,
and the whole suite green (24 suites, 271 tests). One type check in the middle of
the run failed on `app/(tabs)/reports.tsx` (`trendNearestIndex`), a file of the
Reports lane being written at the same time; the next run was clean.

- [x] The confirmation names the counts and the file; Cancel changes nothing; Remove writes the backup first and only then removes every transaction and transfer in one transaction.
- [x] Accounts, categories, budgets and recurring rules are unchanged afterwards; every balance equals its opening balance; an active recurring rule still posts on its next due date.
- [x] The backup file exists in the documents folder with the date-time name and the existing backup format; older backups with the pattern are removed; a failure to write it removes nothing and shows the failure message.
- [x] The done message names the counts and the file and offers "Share a copy", which opens the share sheet on the file.
- [x] "Restore last backup" appears only when a backup exists, shows its date, asks for a confirmation and replaces all data as the import does; the restored data includes the removed transactions.
- [x] The record of fired budget alerts is cleared by a removal.
- [x] The iOS configuration shares the documents folder with the Files app.
- [x] The file-name helpers are pure and tested; `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): the texts in English and Russian; the counts; the share sheet; the restore row and restore; close and reopen the app after a removal and confirm the transactions are still gone (the known Expo Go risk); the Home balance equals the opening balances.

## Outcome

**What was built.** Settings can save a local backup and then remove every
transaction and transfer, and can restore that backup. No dictionary, no schema
and no dependency was touched.

- `src/domain/backupFiles.ts` (new, pure): `BACKUP_FILE_PREFIX` /
  `BACKUP_FILE_EXTENSION`, `backupFileName(date)` (`hasabxesib-backup-YYYY-MM-DD-HHmm.json`
  from the phone's local date and time), `backupDateFromFileName(name)` (the
  local date and time back, or null — an impossible date or time such as
  30 February or 24:00 is rejected by comparing every field after the calendar
  builds the date), `isBackupFileName(name)` (defined as
  `backupDateFromFileName(name) !== null`, so the two can never disagree) and
  `outdatedBackupFiles(names, keep)` (every other backup, so only the newest
  stays; unrelated files are never listed; input order kept).
- `src/domain/__tests__/backupFiles.test.ts` (new): 17 tests — the spec's
  example name, zero padding, the wall clock (not UTC), text order equals time
  order, purity, near-miss names, impossible dates and times, leap day and year
  turn round-trips, the two predicates agreeing, and the outdated selection
  ignoring non-backups and leaving its input untouched.
- `src/db/repositories.ts`: `deleteAllTransactionsAndTransfers()`, which deletes
  `transfers` then `transactions` in one `withTransactionSync` — accounts,
  categories, budgets, recurring rules and settings are untouched.
- `src/services/backup.ts` (177 lines added; the export and import functions keep
  their behaviour — only the shared `errorMessage` helper replaces the identical
  inline expression in the import's catch): `latestBackupFile()` (the newest
  backup in `Paths.document`, with its name, uri and decoded date),
  `removeAllTransactionsWithBackup(backupName)` (the sequence: read the rows
  that go into the file, serialise them with `serializeBackup` and the current
  time, write `file`, read it back and compare it with what was written, delete
  the older backups, then `deleteAllTransactionsAndTransfers()` and
  `setSetting('notifiedAlerts', '{}')`), `restoreLatestBackup()` (the import's
  `parseBackup` + `replaceAllData` on the newest file's text),
  `canShareFiles()` and `shareFileCopy(uri)`.
- `src/stores/useDataStore.ts`: `removeAllTransactions(backupName)` and
  `restoreLastBackup()`, each calling the service and reloading every list when
  it succeeds.
- `app/(tabs)/settings.tsx`: the Data group gains "Remove all transactions" (the
  shared `Button variant="danger"` — the app's other destructive actions — under
  a divider below the import row and its warning) and, only while a backup
  exists, "Restore last backup" (a data pill) with `settings.restoreBackupBody`
  as its caption. Both are disabled while either runs and show the data buttons'
  "…" while busy. The confirmation names `transactions.count`/`countOne`,
  `settings.transferCount`/`transferCountOne` and the file name; the done alert
  names the same counts and the file and offers `settings.shareCopy` only when
  the device has a share sheet; a failure shows `common.error` +
  `settings.removeAllFailed`; the restore confirmation uses the backup's date
  and time and its done message is the import's. The backup's presence is
  re-read with `useFocusEffect` (so it is checked when the screen opens) and
  after a removal or a restore.
- `app.json`: `ios.infoPlist` gains `UIFileSharingEnabled` and
  `LSSupportsOpeningDocumentsInPlace`, so the documents folder is visible in the
  Files app.

**Rows left open.** Everything that needs a device, because jest has no database
or file-system seam (spec, "Testing decisions"): the write and read-back of the
file, the listing and deletion of older backups, the SQL delete and its
survival across a restart, the share sheet, the restore row's appearance and the
restore itself, and the cleared budget-alert record. The iOS keys need a build:
Expo Go ignores `ios.infoPlist`. The removal's failure path was reviewed, not
exercised.

**Phone check.**
1. Settings → "Remove all transactions" in English and in Russian: the title,
   both counts and the file name read correctly, and "0 transactions" (or the
   singular) appears when there is one.
2. Cancel changes nothing. Remove: the done alert repeats the counts and the
   file, and "Share a copy" opens the share sheet on that file (say, into
   Files/Drive).
3. The Transactions list is empty, Home's total equals the sum of the opening
   balances, Accounts still lists every account with its opening balance,
   categories, budgets and recurring rules are unchanged, and a recurring rule
   due after the removal posts on its date.
4. In the Files app (iOS, a build — not Expo Go): HasabXesib appears and holds
   `hasabxesib-backup-YYYY-MM-DD-HHmm.json`. A second removal leaves exactly one
   backup there; the Settings row "Restore last backup" shows the newest date.
5. Restore: after a confirmation the app says "Import complete", the removed
   transactions are back and the balances return.
6. After spending into a budget again, the 80% and 100% alerts can fire again in
   the current month (the record was cleared).
7. **Close and reopen the app** after a removal: the transactions must still be
   gone (the known Expo Go bulk-write risk in the ticket's head).
8. Force a write failure if you can (no free space): nothing is removed and the
   message says the backup could not be saved.

**Decisions made without the user.**
1. The screen fixes the file name when the confirmation opens and passes it to
   the store action, so the name the user agrees to is the name on disk. The
   alternative (the service naming the file at write time) could show one name
   in the confirmation and write another across a minute boundary. If the alert
   stays open for a while, the name keeps the moment the confirmation opened;
   `exportedAt` inside the JSON keeps the moment of the write.
2. The confirmation's counts come from the store's lists (the same rows the
   repository selects on load/reload). The service reports the length of the
   lists it serialised, so the done message's counts describe exactly what the
   backup holds and what was deleted.
3. "Written and checked" is a read-back: the file is read again and compared
   with the JSON that was written, not merely checked for existence and size. A
   file that fails the check is deleted (so a corrupt file is never offered for
   a restore) and the sequence stops before anything is removed.
4. Older backups are deleted after the check and before the removal; a stale
   file that resists deletion does not stop the removal (it is logged nowhere —
   there is no user-facing wording for it).
5. The fired-alert record is cleared in the service, right after the removal,
   with `setSetting('notifiedAlerts', '{}')` — before the store's reload, so the
   next budget evaluation can fire again. The restore does not clear it: it
   behaves exactly as the JSON import does.
6. One failure message covers the whole sequence (`settings.removeAllFailed`):
   ticket 00 has no separate wording for "the backup was saved but the database
   write failed", and that transaction rolls back, so nothing is removed either.
   The technical detail travels in the outcome's `error` and the screen does not
   show it (the ticket names one message).
7. The restore's confirm button is `common.apply` and its failure alert is the
   import's (`errors.importFailed` with the detail), because ticket 00 gives no
   restore-specific button or failure string.
8. "Remove all transactions" reuses the shared `Button variant="danger"`, which
   is how the transaction, recurring and account deletions are drawn, instead of
   a new danger-tinted pill: no new colour and no literal radius.
9. The restore row is one of the existing data pills with the backup's date and
   time as a caption under it, formatted with `Intl.DateTimeFormat` on
   `useFormatters()`'s locale (the pattern `DateField` uses) — the app has no
   date formatter in `useFormatters` to reuse.
10. The backup's presence is checked in `useFocusEffect` (expo-router's) and not
    in a mount effect, so returning to Settings after something changes the
    folder (the Files app can) refreshes the row.
11. `shareFileCopy` reuses the exports' existing share-sheet `dialogTitle`
    literal ('HasabXesib backup') rather than adding a string: this ticket must
    not edit the dictionaries. If the orchestrator wants it translated, it needs
    a row in a later wave.
12. The store imports the service statically (no cycle: the service imports the
    repository, never the store), so the Settings action is the plain call the
    ticket asks for.
