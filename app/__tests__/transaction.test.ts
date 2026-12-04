/**
 * Transaction screen (ticket 50): the scroll content's bottom padding is the
 * prototype's 26 below the Cancel button, plus whatever the keyboard covers.
 * The actions block is pinned to the bottom of that content, so a wrong value
 * here either hides the buttons behind the keyboard or leaves a gap above it.
 */
import { scrollBottomPadding } from '../transaction';

describe('transaction screen scroll bottom padding', () => {
  it('is the prototype\'s 26 when no keyboard is shown', () => {
    expect(scrollBottomPadding(0)).toBe(26);
  });

  it('adds the full keyboard inset on top of the 26', () => {
    expect(scrollBottomPadding(300)).toBe(326);
  });

  it('never drops below 26 when the inset is negative (platforms report -1 while measuring)', () => {
    expect(scrollBottomPadding(-1)).toBe(26);
  });
});
