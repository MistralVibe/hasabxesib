import {
  dueOccurrences, materializeDue, nextDueAfterMaterialize, nextUnskippedDueDate, skipOccurrence,
  unskipOccurrence, upcomingOccurrences, upcomingQueue,
} from '../recurring';
import { RecurringRule } from '../types';

const rule = (partial: Partial<RecurringRule>): RecurringRule => ({
  id: 'r1', accountId: 'a1', categoryId: 'c-sub', type: 'expense', amount: 999,
  note: 'Gym', frequency: 'monthly', startDate: '2026-01-31', nextDueDate: '2026-01-31',
  skippedDates: [], isActive: true, createdAt: '', updatedAt: '', ...partial,
});

describe('dueOccurrences', () => {
  it('returns all unskipped occurrences up to and including now', () => {
    const r = rule({ nextDueDate: '2026-11-30' });
    expect(dueOccurrences(r, '2026-12-05')).toEqual(['2026-11-30']);
    expect(dueOccurrences(r, '2026-12-30')).toEqual(['2026-11-30', '2026-12-30']);
  });

  it('excludes skipped dates', () => {
    const r = rule({ nextDueDate: '2026-11-30', skippedDates: ['2026-11-30'] });
    expect(dueOccurrences(r, '2026-12-05')).toEqual([]);
    expect(dueOccurrences(r, '2026-12-30')).toEqual(['2026-12-30']);
  });

  it('returns empty when nothing is due', () => {
    const r = rule({ nextDueDate: '2027-01-31' });
    expect(dueOccurrences(r, '2026-12-05')).toEqual([]);
  });
});

describe('materializeDue', () => {
  it('posts each due occurrence once and advances nextDueDate past now', () => {
    const r = rule({ frequency: 'weekly', startDate: '2026-11-01', nextDueDate: '2026-11-01' });
    const result = materializeDue(r, '2026-11-20');
    expect(result.postDates).toEqual(['2026-11-01', '2026-11-08', '2026-11-15']);
    expect(result.updatedRule.nextDueDate).toBe('2026-11-22');
    expect(result.transactions).toHaveLength(3);
    expect(result.transactions[0]).toMatchObject({
      accountId: 'a1', categoryId: 'c-sub', type: 'expense', amount: 999, date: '2026-11-01', recurringRuleId: 'r1',
    });
    // original rule untouched (pure)
    expect(r.nextDueDate).toBe('2026-11-01');
  });

  it('monthly clamps Jan 31 across months', () => {
    const r = rule({ frequency: 'monthly', startDate: '2026-01-31', nextDueDate: '2026-01-31' });
    const result = materializeDue(r, '2026-04-05');
    expect(result.postDates).toEqual(['2026-01-31', '2026-02-28', '2026-03-28']);
    expect(nextDueAfterMaterialize(r, '2026-04-05')).toBe('2026-04-28');
  });
});

describe('skipOccurrence / upcomingOccurrences', () => {
  it('skip marks a date and is idempotent', () => {
    const r = rule({ nextDueDate: '2026-11-30' });
    const skipped = skipOccurrence(r, '2026-11-30');
    expect(skipped.skippedDates).toEqual(['2026-11-30']);
    expect(skipOccurrence(skipped, '2026-11-30').skippedDates).toEqual(['2026-11-30']);
  });

  it('upcomingOccurrences lists future dates excluding skipped', () => {
    const r = rule({ frequency: 'monthly', startDate: '2026-09-15', nextDueDate: '2026-11-15', skippedDates: ['2026-12-15'] });
    expect(upcomingOccurrences(r, '2026-11-26', 3)).toEqual(['2027-01-15', '2027-02-15', '2027-03-15']);
  });
});

describe('unskipOccurrence', () => {
  it('removes the date from skippedDates, leaving the other dates and the rule untouched', () => {
    const r = rule({ nextDueDate: '2026-11-30', skippedDates: ['2026-11-30', '2026-12-30'] });
    const unskipped = unskipOccurrence(r, '2026-11-30');
    expect(unskipped.skippedDates).toEqual(['2026-12-30']);
    expect(unskipped.nextDueDate).toBe('2026-11-30');
    expect(r.skippedDates).toEqual(['2026-11-30', '2026-12-30']);
  });

  it('is idempotent: unskipping a date that is not skipped returns the rule as is', () => {
    const r = rule({ nextDueDate: '2026-11-30' });
    expect(unskipOccurrence(r, '2026-11-30')).toBe(r);
  });

  it('makes the date due again for the auto-post logic', () => {
    const skipped = skipOccurrence(rule({ nextDueDate: '2026-11-30' }), '2026-11-30');
    expect(dueOccurrences(skipped, '2026-12-05')).toEqual([]);
    expect(dueOccurrences(unskipOccurrence(skipped, '2026-11-30'), '2026-12-05')).toEqual(['2026-11-30']);
  });
});

describe('nextUnskippedDueDate', () => {
  it('returns nextDueDate when it is not skipped', () => {
    expect(nextUnskippedDueDate(rule({ nextDueDate: '2026-11-30' }))).toBe('2026-11-30');
  });

  it('moves past skipped dates without changing the stored nextDueDate', () => {
    const r = rule({ nextDueDate: '2026-11-30', skippedDates: ['2026-11-30', '2026-12-30'] });
    expect(nextUnskippedDueDate(r)).toBe('2027-01-30');
    expect(r.nextDueDate).toBe('2026-11-30');
  });

  it('moves back when the skip is undone', () => {
    const skipped = skipOccurrence(rule({ nextDueDate: '2026-11-30' }), '2026-11-30');
    expect(nextUnskippedDueDate(skipped)).toBe('2026-12-30');
    expect(nextUnskippedDueDate(unskipOccurrence(skipped, '2026-11-30'))).toBe('2026-11-30');
  });
});

describe('upcomingQueue', () => {
  // Monthly on the 15th; today is 2026-11-10.
  const monthly = (partial: Partial<RecurringRule>): RecurringRule => rule({
    frequency: 'monthly', startDate: '2026-09-15', nextDueDate: '2026-11-15', ...partial,
  });
  const due = (date: string) => ({ date, skipped: false });
  const skipped = (date: string) => ({ date, skipped: true });

  it('lists the next unskipped dates in order when nothing is skipped', () => {
    expect(upcomingQueue(monthly({}), '2026-11-10', 3)).toEqual([due('2026-11-15'), due('2026-12-15'), due('2027-01-15')]);
  });

  it('keeps a skipped date inside the window, in date order, and still shows the next unskipped ones', () => {
    expect(upcomingQueue(monthly({ skippedDates: ['2026-12-15'] }), '2026-11-10', 3)).toEqual([
      due('2026-11-15'), skipped('2026-12-15'), due('2027-01-15'), due('2027-02-15'),
    ]);
  });

  it('keeps the next due date visible once it is skipped, and drops it again on undo', () => {
    const r = skipOccurrence(monthly({}), '2026-11-15');
    expect(upcomingQueue(r, '2026-11-10', 3)).toEqual([
      skipped('2026-11-15'), due('2026-12-15'), due('2027-01-15'), due('2027-02-15'),
    ]);
    expect(upcomingQueue(unskipOccurrence(r, '2026-11-15'), '2026-11-10', 3)).toEqual([
      due('2026-11-15'), due('2026-12-15'), due('2027-01-15'),
    ]);
  });

  it('lists skipped dates on both sides of the due dates, sorted by date', () => {
    expect(upcomingQueue(monthly({ skippedDates: ['2027-01-15', '2026-11-15'] }), '2026-11-10', 2)).toEqual([
      skipped('2026-11-15'), due('2026-12-15'), skipped('2027-01-15'), due('2027-02-15'),
    ]);
  });

  it('leaves out skipped dates outside the window: before it or past its last due date', () => {
    const r = monthly({ skippedDates: ['2026-10-15', '2027-03-15'] });
    expect(upcomingQueue(r, '2026-11-10', 3)).toEqual([due('2026-11-15'), due('2026-12-15'), due('2027-01-15')]);
  });

  it('returns an empty queue when nothing is upcoming', () => {
    expect(upcomingQueue(monthly({}), '2026-11-10', 0)).toEqual([]);
  });
});
