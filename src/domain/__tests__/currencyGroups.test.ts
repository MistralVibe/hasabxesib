import { CurrencyInfo, listCurrencies } from '../currencies';
import { POPULAR_CURRENCY_CODES, groupCurrencies } from '../currencyGroups';

const c = (code: string, name = code): CurrencyInfo => ({ code, name });

describe('groupCurrencies', () => {
  it('lists the prototype popular group: TMT, USD, EUR', () => {
    expect([...POPULAR_CURRENCY_CODES]).toEqual(['TMT', 'USD', 'EUR']);
  });

  it('puts the popular currencies first, in popular order rather than name order', () => {
    const list = [c('EUR', 'Euro'), c('GBP', 'Pound Sterling'), c('TMT', 'Turkmenistani Manat'), c('USD', 'US Dollar')];
    expect(groupCurrencies(list)).toEqual({
      popular: [list[2], list[3], list[0]],
      rest: [list[1]],
    });
  });

  it('keeps the input order inside the rest group', () => {
    const list = [c('RUB'), c('GBP'), c('TRY'), c('KZT')];
    expect(groupCurrencies(list).rest.map((x) => x.code)).toEqual(['RUB', 'GBP', 'TRY', 'KZT']);
  });

  it('shows every currency exactly once across the two groups', () => {
    const list = listCurrencies('en');
    const { popular, rest } = groupCurrencies(list);
    const shown = [...popular, ...rest].map((x) => x.code).sort();
    expect(shown).toEqual(list.map((x) => x.code).sort());
    // every popular code is a real entry of the currency table
    expect(popular.map((x) => x.code)).toEqual([...POPULAR_CURRENCY_CODES]);
    expect(popular.every((x) => x.name.length > 0)).toBe(true);
  });

  it('skips a popular code the list does not contain', () => {
    expect(groupCurrencies([c('GBP')])).toEqual({ popular: [], rest: [c('GBP')] });
  });

  it('returns empty groups for an empty list (a search with no match)', () => {
    expect(groupCurrencies([])).toEqual({ popular: [], rest: [] });
  });
});
