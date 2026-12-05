/**
 * Pure helpers for the app's own backup files (v2 ticket 03).
 *
 * "Remove all transactions" writes a JSON backup into the app's documents
 * folder before it removes anything, and only the newest one is kept. The file
 * is named after the local date and time of the write, so the name sorts
 * chronologically and can be read back:
 * `hasabxesib-backup-YYYY-MM-DD-HHmm.json` (`hasabxesib-backup-2026-12-05-1430.json`).
 *
 * Local time on purpose: the name is something the user sees in the Files app,
 * next to the clock on their phone, not a UTC stamp. Everything here is pure —
 * the file system work lives in `src/services/backup.ts`.
 */

export const BACKUP_FILE_PREFIX = 'hasabxesib-backup-';
export const BACKUP_FILE_EXTENSION = '.json';

/** `hasabxesib-backup-2026-12-05-1430.json`: year, month, day, hour, minute. */
const BACKUP_FILE_NAME = /^hasabxesib-backup-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})\.json$/;

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

/** The backup's file name for a moment in time, in the phone's local time. */
export function backupFileName(date: Date): string {
  const day = `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}`;
  return `${BACKUP_FILE_PREFIX}${day}-${time}${BACKUP_FILE_EXTENSION}`;
}

/**
 * The local date and time a backup's name encodes, or null when the name is
 * not one of the app's backups (or encodes an impossible date, such as
 * 30 February, or a time past 23:59).
 */
export function backupDateFromFileName(name: string): Date | null {
  const match = BACKUP_FILE_NAME.exec(name);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  if (hours > 23 || minutes > 59) return null;
  const date = new Date(year, month - 1, day, hours, minutes);
  // A date the calendar rolls over (30 February becomes 2 March) is not a name
  // this app wrote: every field must come back exactly as it went in.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hours ||
    date.getMinutes() !== minutes
  ) {
    return null;
  }
  return date;
}

/**
 * One of the app's backups: its file name and the local date and time the name
 * encodes.
 */
export interface BackupFileEntry {
  name: string;
  date: Date;
}

/**
 * A folder's names that are this app's backups, each parsed once: unrelated
 * files (and names whose date or time never happens) are left out, and the
 * order is preserved. Every caller that needs both the name and the date —
 * the newest backup, the older ones to delete once a new one is written —
 * reads them from this one parse.
 */
export function backupFilesIn(names: readonly string[]): BackupFileEntry[] {
  const files: BackupFileEntry[] = [];
  for (const name of names) {
    const date = backupDateFromFileName(name);
    if (date) files.push({ name, date });
  }
  return files;
}
