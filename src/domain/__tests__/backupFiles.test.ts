import {
  BACKUP_FILE_EXTENSION,
  BACKUP_FILE_PREFIX,
  backupDateFromFileName,
  backupFileName,
  backupFilesIn,
} from '../backupFiles';

const pad = (value: number) => String(value).padStart(2, '0');

describe('backupFileName', () => {
  it('names the file after the local date and time', () => {
    expect(backupFileName(new Date(2026, 11, 5, 14, 30))).toBe('hasabxesib-backup-2026-12-05-1430.json');
  });

  it('zero-pads every part', () => {
    expect(backupFileName(new Date(2026, 0, 1, 0, 5))).toBe('hasabxesib-backup-2026-01-01-0005.json');
    expect(backupFileName(new Date(2026, 8, 9, 9, 0))).toBe('hasabxesib-backup-2026-09-09-0900.json');
  });

  it('takes the wall clock, not UTC: the late-evening name keeps its own day', () => {
    // A UTC-based name would slide to the next day (or back a day) in most
    // time zones; the name must mirror the fields the phone shows.
    const late = new Date(2026, 11, 5, 23, 59);
    const expected = `hasabxesib-backup-${late.getFullYear()}-${pad(late.getMonth() + 1)}-${pad(late.getDate())}-${pad(late.getHours())}${pad(late.getMinutes())}.json`;
    expect(backupFileName(late)).toBe(expected);
    expect(backupFileName(late)).toBe('hasabxesib-backup-2026-12-05-2359.json');
  });

  it('builds the name from the shared prefix and extension', () => {
    const name = backupFileName(new Date(2026, 11, 5, 14, 30));
    expect(name.startsWith(BACKUP_FILE_PREFIX)).toBe(true);
    expect(name.endsWith(BACKUP_FILE_EXTENSION)).toBe(true);
  });

  it('sorts chronologically as text, so the newest backup is the last name', () => {
    const earlier = backupFileName(new Date(2026, 11, 5, 14, 30));
    const later = backupFileName(new Date(2026, 11, 5, 14, 31));
    const nextYear = backupFileName(new Date(2027, 0, 1, 0, 0));
    expect(earlier < later).toBe(true);
    expect(later < nextYear).toBe(true);
  });

  it('does not change the date it is given', () => {
    const date = new Date(2026, 11, 5, 14, 30);
    const before = date.getTime();
    backupFileName(date);
    expect(date.getTime()).toBe(before);
  });
});

describe('backupFilesIn', () => {
  it('recognises the names the app writes, with the date each one encodes', () => {
    const written = new Date(2026, 11, 5, 14, 30);
    expect(backupFilesIn([backupFileName(written), 'hasabxesib-backup-1999-01-01-0000.json'])).toEqual([
      { name: 'hasabxesib-backup-2026-12-05-1430.json', date: written },
      { name: 'hasabxesib-backup-1999-01-01-0000.json', date: new Date(1999, 0, 1, 0, 0) },
    ]);
  });

  it('leaves out other files and near misses', () => {
    const notBackups = [
      '',
      'hasabxesib-backup.json',
      'hasabxesib-backup-2026-12-05.json',
      'hasabxesib-backup-2026-12-05-1430.JSON',
      'hasabxesib-backup-2026-12-05-1430.json.bak',
      'hasabxesib-backup-2026-12-5-1430.json',
      'hasabxesib-backup-2026-12-05-143.json',
      'backup-hasabxesib-2026-12-05-1430.json',
      'hasabxesib-backup-2026-12-05-1430-copy.json',
      'hasabxesib-transactions-1765000000000.csv',
      'notes.txt',
    ];
    expect(backupFilesIn(notBackups)).toEqual([]);
  });

  it('leaves out a name whose date or time never happens', () => {
    const impossible = [
      'hasabxesib-backup-2026-02-30-1430.json',
      'hasabxesib-backup-2026-13-01-1430.json',
      'hasabxesib-backup-2026-00-10-1430.json',
      'hasabxesib-backup-2026-12-05-2400.json',
      'hasabxesib-backup-2026-12-05-1460.json',
    ];
    expect(backupFilesIn(impossible)).toEqual([]);
  });

  it('keeps the folder’s order and leaves the names it is given untouched', () => {
    const newest = 'hasabxesib-backup-2026-12-05-1430.json';
    const older = 'hasabxesib-backup-2026-12-05-1200.json';
    const names = ['notes.txt', newest, older, 'hasabxesib-backup-2026-02-30-1430.json'];
    expect(backupFilesIn(names).map((file) => file.name)).toEqual([newest, older]);
    expect(names).toEqual(['notes.txt', newest, older, 'hasabxesib-backup-2026-02-30-1430.json']);
  });

  it('is empty for an empty folder', () => {
    expect(backupFilesIn([])).toEqual([]);
  });
});

describe('backupDateFromFileName', () => {
  it('reads the date and time back', () => {
    const written = new Date(2026, 11, 5, 14, 30);
    expect(backupDateFromFileName(backupFileName(written))).toEqual(written);
  });

  it('round-trips a leap day and the turn of a year', () => {
    for (const date of [new Date(2028, 1, 29, 8, 15), new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1, 0, 0)]) {
      expect(backupDateFromFileName(backupFileName(date))).toEqual(date);
    }
  });

  it('returns null for anything that is not a backup name', () => {
    expect(backupDateFromFileName('notes.txt')).toBeNull();
    expect(backupDateFromFileName('hasabxesib-backup-2026-12-05-1430.json.bak')).toBeNull();
    expect(backupDateFromFileName('hasabxesib-backup-2026-02-30-1430.json')).toBeNull();
    expect(backupDateFromFileName('hasabxesib-backup-2026-12-05-2400.json')).toBeNull();
  });

  it('agrees with backupFilesIn on every name', () => {
    const names = [
      backupFileName(new Date(2026, 11, 5, 14, 30)),
      'hasabxesib-backup-2026-02-30-1430.json',
      'hasabxesib-transactions-1765000000000.csv',
    ];
    for (const name of names) {
      expect(backupFilesIn([name]).length === 1).toBe(backupDateFromFileName(name) !== null);
    }
  });
});
