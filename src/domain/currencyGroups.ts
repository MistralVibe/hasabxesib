import { CurrencyInfo } from './currencies';

/**
 * Currencies shown first in the onboarding picker, in this order
 * (prototype-onboarding.html: TMT first, then USD and EUR).
 */
export const POPULAR_CURRENCY_CODES: readonly string[] = ['TMT', 'USD', 'EUR'];

export interface CurrencyGroups {
  /** The popular currencies, in POPULAR_CURRENCY_CODES order. */
  popular: CurrencyInfo[];
  /** Every other currency, in the order the list came in. */
  rest: CurrencyInfo[];
}

/**
 * Splits a currency list (already filtered by the caller's search) into the
 * "Popular" group and the rest. A popular code the list does not contain is
 * skipped; every input currency appears in exactly one group.
 */
export function groupCurrencies(currencies: CurrencyInfo[]): CurrencyGroups {
  const popular: CurrencyInfo[] = [];
  const rest: CurrencyInfo[] = [];
  const popularSet = new Set(POPULAR_CURRENCY_CODES);
  const byCode = new Map(currencies.map((currency) => [currency.code, currency]));
  for (const code of POPULAR_CURRENCY_CODES) {
    const currency = byCode.get(code);
    if (currency) popular.push(currency);
  }
  for (const currency of currencies) {
    if (!popularSet.has(currency.code)) rest.push(currency);
  }
  return { popular, rest };
}
