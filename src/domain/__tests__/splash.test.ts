/**
 * The splash's hand-over rule (v2 ticket 09). The rule is pure, so it is
 * checked here, with no layout, router or notification module in the way: the
 * app's content may render once the fonts are ready — loaded, or failed and
 * falling back to the system font — and the phrase has had its hold.
 */
import { FontState, SPLASH_HOLD_MS, splashHandedOver } from '../splash';

const loading: FontState = { loaded: false, error: null };
const loaded: FontState = { loaded: true, error: null };
const failed: FontState = { loaded: false, error: new Error('font download failed') };

describe('the splash hand-over', () => {
  it('holds while the fonts load, however long the splash has been up', () => {
    expect(splashHandedOver(loading, 0)).toBe(false);
    expect(splashHandedOver(loading, 5000)).toBe(false);
  });

  it('holds until the phrase has had 1200 ms to be read', () => {
    expect(SPLASH_HOLD_MS).toBe(1200);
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
