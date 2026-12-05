/**
 * The splash (ticket 09). Two parts are checkable without a phone: the rule
 * that decides when the app's content replaces the splash, and the one
 * dictionary key the phrase comes from (en is the source dictionary; ru must
 * carry the same key, and the texts are the user's chosen phrase 1).
 */
import { en } from '@/i18n/en';
import { ru } from '@/i18n/ru';
import { splashHandedOver } from '../_layout';

// The layout is imported for its rule only, so notifications are stubbed: their
// module scope sets a handler that jest-expo's mock cannot complete, and the
// rule under test touches none of it.
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

const loading = { loaded: false, error: null };
const loaded = { loaded: true, error: null };
const failed = { loaded: false, error: new Error('font download failed') };

describe('the splash hand-over', () => {
  it('holds while the fonts load, however long the splash has been up', () => {
    expect(splashHandedOver(loading, 0)).toBe(false);
    expect(splashHandedOver(loading, 5000)).toBe(false);
  });

  it('holds until the phrase has had 1200 ms to be read', () => {
    expect(splashHandedOver(loaded, 0)).toBe(false);
    expect(splashHandedOver(loaded, 1199)).toBe(false);
    expect(splashHandedOver(loaded, 1200)).toBe(true);
  });

  it('proceeds with the system font after the same wait when the fonts fail', () => {
    expect(splashHandedOver(failed, 1199)).toBe(false);
    expect(splashHandedOver(failed, 1200)).toBe(true);
  });

  it('takes the hold from the caller, so the 1200 ms lives in one place', () => {
    expect(splashHandedOver(loaded, 400, 400)).toBe(true);
    expect(splashHandedOver(loading, 400, 400)).toBe(false);
  });
});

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
