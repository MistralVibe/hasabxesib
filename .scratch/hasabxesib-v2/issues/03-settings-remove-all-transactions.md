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

**Status:** ready-for-agent

- [ ] The confirmation names the counts and the file; Cancel changes nothing; Remove writes the backup first and only then removes every transaction and transfer in one transaction.
- [ ] Accounts, categories, budgets and recurring rules are unchanged afterwards; every balance equals its opening balance; an active recurring rule still posts on its next due date.
- [ ] The backup file exists in the documents folder with the date-time name and the existing backup format; older backups with the pattern are removed; a failure to write it removes nothing and shows the failure message.
- [ ] The done message names the counts and the file and offers "Share a copy", which opens the share sheet on the file.
- [ ] "Restore last backup" appears only when a backup exists, shows its date, asks for a confirmation and replaces all data as the import does; the restored data includes the removed transactions.
- [ ] The record of fired budget alerts is cleared by a removal.
- [ ] The iOS configuration shares the documents folder with the Files app.
- [ ] The file-name helpers are pure and tested; `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <your test file>` pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): the texts in English and Russian; the counts; the share sheet; the restore row and restore; close and reopen the app after a removal and confirm the transactions are still gone (the known Expo Go risk); the Home balance equals the opening balances.

## Outcome

_(filled in by the implementer)_
