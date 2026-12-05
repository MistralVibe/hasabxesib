import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { buildTransactionsCsv, parseBackup, serializeBackup, BackupData } from '@/domain/export';
import {
  backupDateFromFileName, isBackupFileName, outdatedBackupFiles,
} from '@/domain/backupFiles';
import {
  deleteAllTransactionsAndTransfers, listAccounts, listBudgets, listCategories, listRecurringRules,
  listTransactions, listTransfers, replaceAllData, setSetting,
} from '@/db/repositories';
import { decodeBase64 } from '@/utils/base64';

// Export/import via share sheet. Parsing/validation live in the pure domain
// module (src/domain/export.ts). expo-file-system SDK-58 API: File + Paths.
//
// v2 ticket 03 adds the app's own backup in its documents folder: written
// before "remove all transactions", restorable from Settings, and shared as a
// copy. The name rules live in src/domain/backupFiles.ts; this module owns the
// sequence and the file system.

export async function exportCsv(currency: string): Promise<string | null> {
  const csv = buildTransactionsCsv(listTransactions(), listAccounts(), listCategories(), currency);
  const file = new File(Paths.cache, `hasabxesib-transactions-${Date.now()}.csv`);
  await file.write(csv);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'HasabXesib CSV' });
  }
  return file.uri;
}

export async function exportJsonBackup(): Promise<string | null> {
  const data = {
    accounts: listAccounts(),
    categories: listCategories(),
    transactions: listTransactions(),
    transfers: listTransfers(),
    budgets: listBudgets(),
    recurringRules: listRecurringRules(),
  };
  const json = serializeBackup(data, new Date().toISOString());
  const file = new File(Paths.cache, `hasabxesib-backup-${Date.now()}.json`);
  await file.write(json);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'HasabXesib backup' });
  }
  return file.uri;
}

export async function importJsonBackup(asset: {
  base64?: string | null;
  uri?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    let json: string;
    if (asset.base64) {
      // Web picker path: content inline, no file-system access at all.
      json = decodeBase64(asset.base64);
    } else if (asset.uri) {
      // Android: keep the SAF content:// uri (copyToCacheDirectory: false) — Expo Go's
      // FilePermissionService denies reads of the DocumentPicker cache copy, but the
      // legacy API reads content URIs via ContentResolver under the SAF grant.
      // iOS: file:// tmp copy from the picker, readable directly.
      json = await LegacyFS.readAsStringAsync(asset.uri);
    } else {
      throw new Error('Picked file has no readable content');
    }
    const data = parseBackup(json);
    replaceAllData(data);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

// ---- the app's own backup (documents folder) ----

/** A backup file in the app's documents folder. */
export interface BackupFileInfo {
  name: string;
  uri: string;
  /** The local date and time the name encodes (`src/domain/backupFiles.ts`). */
  date: Date;
}

/** What a removal reports back to the screen: where the backup is, and what went. */
export type RemoveAllOutcome =
  | { ok: true; fileName: string; uri: string; transactions: number; transfers: number }
  | { ok: false; error: string };

export type RestoreOutcome = { ok: true } | { ok: false; error: string };

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** The documents folder, or null where the platform has none (the web smoke target). */
function documentsDirectory(): Directory | null {
  try {
    return new Directory(Paths.document);
  } catch {
    return null;
  }
}

/** The names of the app's backups in a folder; empty when the folder cannot be read. */
function backupFileNames(directory: Directory): string[] {
  try {
    return directory.list().map((entry) => entry.name).filter(isBackupFileName);
  } catch {
    return [];
  }
}

/** The newest backup in the app's documents folder, or null when there is none. */
export function latestBackupFile(): BackupFileInfo | null {
  const directory = documentsDirectory();
  if (!directory) return null;
  try {
    let latest: BackupFileInfo | null = null;
    for (const name of backupFileNames(directory)) {
      const date = backupDateFromFileName(name);
      if (!date) continue;
      if (latest && date.getTime() <= latest.date.getTime()) continue;
      latest = { name, uri: new File(directory, name).uri, date };
    }
    return latest;
  } catch {
    return null;
  }
}

/** Whether the file on disk is exactly what was written: the check before anything is removed. */
async function isBackupOnDisk(file: File, json: string): Promise<boolean> {
  if (!file.exists || file.size === 0) return false;
  return (await file.text()) === json;
}

/**
 * Save a backup of everything in the app's documents folder, then remove every
 * transaction and every transfer (v2 ticket 03).
 *
 * The order is the promise: the counts are read from the data that goes into
 * the file, the file is written and checked, and only then is the removal run,
 * in one database transaction. Any failure before that leaves the data alone
 * and reports it. Only the newest backup is kept; accounts (with their opening
 * balances), categories, budgets and recurring rules are untouched.
 *
 * `backupName` comes from `backupFileName`, so the name the confirmation
 * showed is the name on disk.
 */
export async function removeAllTransactionsWithBackup(backupName: string): Promise<RemoveAllOutcome> {
  const exportedAt = new Date();
  try {
    const directory = documentsDirectory();
    if (!directory) throw new Error('The documents folder is not available');
    // 1. What will be removed, and what the backup holds.
    const data = {
      accounts: listAccounts(),
      categories: listCategories(),
      transactions: listTransactions(),
      transfers: listTransfers(),
      budgets: listBudgets(),
      recurringRules: listRecurringRules(),
    };
    // 2. The backup, written and read back before anything is removed.
    const json = serializeBackup(data, exportedAt.toISOString());
    const file = new File(directory, backupName);
    await file.write(json);
    if (!(await isBackupOnDisk(file, json))) {
      // A file that did not survive its check must not be offered as a backup later.
      try {
        file.delete();
      } catch {
        // Nothing written to clean up.
      }
      throw new Error('The backup file could not be written');
    }
    removeOlderBackups(directory, backupName);
    // 3. The removal itself, in one database transaction.
    deleteAllTransactionsAndTransfers();
    // Fired budget alerts are forgotten so new spending can warn again this month.
    setSetting('notifiedAlerts', '{}');
    return {
      ok: true,
      fileName: backupName,
      uri: file.uri,
      transactions: data.transactions.length,
      transfers: data.transfers.length,
    };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** Delete every backup but the one just written. A stale file that resists deletion must not stop the removal. */
function removeOlderBackups(directory: Directory, keep: string): void {
  for (const name of outdatedBackupFiles(backupFileNames(directory), keep)) {
    try {
      new File(directory, name).delete();
    } catch {
      // Nothing to report: the new backup is written and the removal goes ahead.
    }
  }
}

/** Replace all data with the newest backup in the documents folder, exactly as the JSON import does. */
export async function restoreLatestBackup(): Promise<RestoreOutcome> {
  try {
    const latest = latestBackupFile();
    if (!latest) throw new Error('No backup found in the documents folder');
    const file = new File(latest.uri);
    const json = await file.text();
    replaceAllData(parseBackup(json));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** Whether the device offers a share sheet; the "share a copy" button is left out when it does not. */
export async function canShareFiles(): Promise<boolean> {
  try {
    return await Sharing.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Open the share sheet on a backup file, as the exports do. A dismissed or broken sheet is not an error. */
export async function shareFileCopy(uri: string): Promise<void> {
  try {
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'HasabXesib backup' });
  } catch {
    // Nothing to report: the file is already in the app's documents folder.
  }
}

export type { BackupData };
