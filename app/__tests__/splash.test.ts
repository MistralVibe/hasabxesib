/**
 * The splash's phrase (v2 ticket 09), as the dictionaries carry it. The
 * hand-over rule moved to `src/domain/splash.ts` and is tested there, so this
 * file needs neither the root layout nor a notification stub: everything here
 * is a dictionary lookup.
 */
import { en } from '@/i18n/en';
import { ru } from '@/i18n/ru';

describe('the splash phrase', () => {
  it('is the user\'s phrase 1 in both languages', () => {
    expect(en.splash.phrase).toBe('Every penny counts.');
    expect(ru.splash.phrase).toBe('Копейка рубль бережёт');
  });

  it('adds the one key to each dictionary, nothing else', () => {
    expect(Object.keys(en.splash)).toEqual(['phrase']);
    expect(Object.keys(ru.splash)).toEqual(['phrase']);
  });
});
