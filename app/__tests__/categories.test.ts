/**
 * Categories screen (ticket 05): the texts and payloads the screen builds are
 * pure functions, so the rules the ticket turns on can be checked without a
 * phone — the used-by counts, the delete affordance each deletion plan gets,
 * and the rule that an untouched name is never submitted.
 */
import { en } from '@/i18n/en';
import { applyCategoryEdit } from '@/domain/categories';
import type { Budget, Category } from '@/domain/types';
import {
  categoryEdit, categoryGroups, categoryTypeName, deleteActionFor, moveBodyText, usedByText,
  type Translate,
} from '../categories';

/**
 * The provider's lookup and interpolation over the English dictionary, so the
 * expected texts are the strings the user reads (en is the source dictionary;
 * ru has the same keys).
 */
const t: Translate = (path, params) => {
  let node: unknown = en;
  for (const part of (path as string).split('.')) {
    node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined;
  }
  if (typeof node !== 'string') throw new Error(`no string at ${path}`);
  return node.replace(/\{(\w+)\}/g, (match, key: string) => (
    params && key in params ? String(params[key]) : match
  ));
};

/** A category with everything filled in; the tests override what they care about. */
function category(overrides: Partial<Category> & { id: string }): Category {
  return {
    nameKey: null,
    name: overrides.id,
    icon: 'cafe',
    color: '#F59E0B',
    type: 'expense',
    isPredefined: false,
    createdAt: '2026-12-05T00:00:00.000Z',
    ...overrides,
  };
}

const budget: Budget = {
  id: 'budget-1',
  categoryId: 'food',
  amount: 5000,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

const food = category({ id: 'food', name: 'Food & dining', nameKey: 'categories.food', isPredefined: true });
const salary = category({ id: 'salary', type: 'income' });
const travel = category({ id: 'travel' });

describe('the category type label', () => {
  it('is the group the category is listed under', () => {
    expect(categoryTypeName(t, 'expense')).toBe(en.categoryManager.expenses);
    expect(categoryTypeName(t, 'income')).toBe(en.categoryManager.income);
  });
});

describe('the used-by text', () => {
  it('joins the transactions and the recurring rules with the dictionary\'s "and"', () => {
    expect(usedByText(t, 3, 2)).toBe(
      `${en.categoryManager.usedByTransactions.replace('{count}', '3')} ${en.common.and} `
      + en.categoryManager.usedByRules.replace('{count}', '2'),
    );
  });

  it('uses the "one" form for a count of one', () => {
    expect(usedByText(t, 1, 1)).toBe(
      `${en.categoryManager.usedByTransactionsOne} ${en.common.and} ${en.categoryManager.usedByRulesOne}`,
    );
  });

  it('leaves out the kind nothing uses, and then joins nothing', () => {
    expect(usedByText(t, 4, 0)).toBe(en.categoryManager.usedByTransactions.replace('{count}', '4'));
    expect(usedByText(t, 4, 0)).not.toContain(en.common.and);
    expect(usedByText(t, 0, 1)).toBe(en.categoryManager.usedByRulesOne);
  });

  it('says what moves and which budget goes with the category', () => {
    expect(moveBodyText(t, 2, 1, 'Travel')).toBe(
      en.categoryManager.moveBody
        .replace('{items}', `${en.categoryManager.usedByTransactions.replace('{count}', '2')} ${en.common.and} ${en.categoryManager.usedByRulesOne}`)
        .replace('{name}', 'Travel'),
    );
  });
});

describe('the delete action of a deletion plan', () => {
  it('cannot delete the last category of a type and names the type', () => {
    expect(deleteActionFor(t, { kind: 'lastOfType', category: food })).toEqual({
      kind: 'blocked',
      caption: en.categoryManager.lastOfType.replace('{type}', en.categoryManager.expenses),
    });
    expect(deleteActionFor(t, { kind: 'lastOfType', category: salary })).toEqual({
      kind: 'blocked',
      caption: en.categoryManager.lastOfType.replace('{type}', en.categoryManager.income),
    });
  });

  it('asks once when nothing uses the category', () => {
    expect(deleteActionFor(t, { kind: 'unused', category: travel, budget: null })).toEqual({
      kind: 'confirm',
      body: en.categoryManager.deleteBody,
    });
  });

  it('mentions the budget that is deleted with an unused category', () => {
    const action = deleteActionFor(t, { kind: 'unused', category: food, budget });
    expect(action.kind).toBe('confirm');
    const body = action.kind === 'confirm' ? action.body : '';
    expect(body).toContain(en.categoryManager.deleteBody);
    expect(body).toContain(en.categoryManager.deleteBodyBudget);
  });

  it('offers the move sheet when something uses the category', () => {
    expect(deleteActionFor(t, {
      kind: 'move',
      category: food,
      budget,
      transactionCount: 2,
      recurringRuleCount: 0,
      candidates: [travel],
    })).toEqual({ kind: 'move' });
  });
});

describe('the edit the editor submits', () => {
  it('sends the icon and the colour only when the name field was not edited', () => {
    const edit = categoryEdit('Food & dining', 'Food & dining', 'Food & dining', 'cafe', '#F59E0B');
    expect(edit).toEqual({ icon: 'cafe', color: '#F59E0B' });
    expect('name' in edit).toBe(false);
  });

  it('sends the trimmed name the user typed when the field was edited', () => {
    expect(categoryEdit('Еда', 'Food & dining', 'Еда', 'cafe', '#F59E0B')).toEqual({
      name: 'Еда',
      icon: 'cafe',
      color: '#F59E0B',
    });
  });

  it('keeps a predefined category\'s translated name when only its icon or colour changed', () => {
    // The editor shows the translated label, which differs from the stored
    // English name — the trap the payload rule exists for.
    const translated = 'Еда и напитки';
    const result = applyCategoryEdit(food, categoryEdit(translated, translated, translated, 'pizza', '#3B82F6'));
    expect(result.ok).toBe(true);
    expect(result.ok && result.category).toMatchObject({
      name: 'Food & dining',
      nameKey: 'categories.food',
      icon: 'pizza',
      color: '#3B82F6',
    });
  });

  it('makes a predefined category custom when the name was typed', () => {
    const result = applyCategoryEdit(food, categoryEdit('Еда', 'Food & dining', 'Еда', 'cafe', '#F59E0B'));
    expect(result.ok && result.category).toMatchObject({ name: 'Еда', nameKey: null });
  });
});

describe('the list groups', () => {
  it('lists Expenses first, then Income, keeping the store order inside each', () => {
    const groups = categoryGroups([salary, food, travel]);
    expect(groups.map((group) => group.type)).toEqual(['expense', 'income']);
    expect(groups[0].items.map((item) => item.id)).toEqual(['food', 'travel']);
    expect(groups[1].items.map((item) => item.id)).toEqual(['salary']);
  });

  it('keeps an empty group, so the captions never swap', () => {
    const groups = categoryGroups([salary]);
    expect(groups[0]).toEqual({ type: 'expense', items: [] });
    expect(groups[1].items).toHaveLength(1);
  });
});
