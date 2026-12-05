import * as fs from 'fs';
import * as path from 'path';
import { Budget, Category, RecurringRule, Transaction } from '../types';
import {
  CATEGORY_NAME_MAX_LENGTH, applyCategoryEdit, planCategoryDeletion, validateCategoryName,
} from '../categories';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../categoryStyle';
import { PREDEFINED_CATEGORIES } from '@/db/seed';

const category = (partial: Partial<Category>): Category => ({
  id: 'c1', nameKey: null, name: 'Food', icon: 'fast-food', color: '#F59E0B',
  type: 'expense', isPredefined: false, createdAt: '', ...partial,
});

const transaction = (partial: Partial<Transaction>): Transaction => ({
  id: 't1', accountId: 'a1', categoryId: 'c1', type: 'expense', amount: 100, note: '',
  date: '2026-12-01', createdAt: '', updatedAt: '', recurringRuleId: null, ...partial,
});

const rule = (partial: Partial<RecurringRule>): RecurringRule => ({
  id: 'r1', accountId: 'a1', categoryId: 'c1', type: 'expense', amount: 999, note: 'Gym',
  frequency: 'monthly', startDate: '2026-01-31', nextDueDate: '2026-01-31',
  skippedDates: [], isActive: true, createdAt: '', updatedAt: '', ...partial,
});

const budget = (partial: Partial<Budget>): Budget => ({
  id: 'b1', categoryId: 'c1', amount: 5000, createdAt: '', updatedAt: '', ...partial,
});

describe('validateCategoryName', () => {
  it('trims the typed name and accepts it', () => {
    expect(validateCategoryName('  Groceries  ')).toEqual({ ok: true, name: 'Groceries' });
  });

  it('requires a name', () => {
    expect(validateCategoryName('')).toEqual({ ok: false, error: 'required' });
    expect(validateCategoryName('   ')).toEqual({ ok: false, error: 'required' });
  });

  it(`rejects a name longer than ${CATEGORY_NAME_MAX_LENGTH} characters and accepts one of exactly that length`, () => {
    expect(CATEGORY_NAME_MAX_LENGTH).toBe(40);
    expect(validateCategoryName('a'.repeat(40))).toEqual({ ok: true, name: 'a'.repeat(40) });
    expect(validateCategoryName('a'.repeat(41))).toEqual({ ok: false, error: 'tooLong' });
    // Trimming happens first, so padding does not count against the limit.
    expect(validateCategoryName(`  ${'a'.repeat(40)}  `)).toEqual({ ok: true, name: 'a'.repeat(40) });
  });
});

describe('applyCategoryEdit', () => {
  const predefined = category({
    id: 'c-food', nameKey: 'categories.food', name: 'Food & dining', icon: 'fast-food',
    color: '#F59E0B', type: 'expense', isPredefined: true,
  });

  it('renaming a predefined category clears its translated-name key', () => {
    const result = applyCategoryEdit(predefined, { name: 'Groceries' });
    expect(result).toEqual({
      ok: true,
      category: { ...predefined, name: 'Groceries', nameKey: null },
    });
  });

  it('renaming a custom category changes the name only', () => {
    const custom = category({ id: 'c-custom', nameKey: null, name: 'Food' });
    const result = applyCategoryEdit(custom, { name: 'Groceries' });
    expect(result).toEqual({ ok: true, category: { ...custom, name: 'Groceries', nameKey: null } });
  });

  it('an icon-only change keeps the translated-name key', () => {
    const result = applyCategoryEdit(predefined, { icon: 'cafe' });
    expect(result).toEqual({ ok: true, category: { ...predefined, icon: 'cafe' } });
    expect(result.ok && result.category.nameKey).toBe('categories.food');
    expect(result.ok && result.category.name).toBe('Food & dining');
  });

  it('a colour-only change keeps the translated-name key', () => {
    const result = applyCategoryEdit(predefined, { color: '#10B981' });
    expect(result).toEqual({ ok: true, category: { ...predefined, color: '#10B981' } });
    expect(result.ok && result.category.nameKey).toBe('categories.food');
  });

  it('an icon and colour change together keeps the translated-name key', () => {
    const result = applyCategoryEdit(predefined, { icon: 'cafe', color: '#10B981' });
    expect(result.ok && result.category.nameKey).toBe('categories.food');
    expect(result.ok && result.category.icon).toBe('cafe');
    expect(result.ok && result.category.color).toBe('#10B981');
  });

  it('a name equal to the current one keeps the key and the name', () => {
    const result = applyCategoryEdit(predefined, { name: '  Food & dining  ', icon: 'cafe' });
    expect(result).toEqual({
      ok: true,
      category: { ...predefined, name: 'Food & dining', icon: 'cafe', nameKey: 'categories.food' },
    });
  });

  it('never changes the type and never mutates its input', () => {
    const result = applyCategoryEdit(predefined, { name: 'Groceries', icon: 'cart', color: '#3B82F6' });
    expect(result.ok && result.category.type).toBe('expense');
    expect(predefined.name).toBe('Food & dining');
    expect(predefined.icon).toBe('fast-food');
    expect(predefined.color).toBe('#F59E0B');
  });

  it('reports a name that breaks the rule and changes nothing', () => {
    expect(applyCategoryEdit(predefined, { name: '   ' })).toEqual({ ok: false, error: 'required' });
    expect(applyCategoryEdit(predefined, { name: 'a'.repeat(41) })).toEqual({ ok: false, error: 'tooLong' });
  });

  it('an empty edit returns the category as it is', () => {
    expect(applyCategoryEdit(predefined, {})).toEqual({ ok: true, category: predefined });
  });
});

describe('planCategoryDeletion', () => {
  const food = category({ id: 'c-food', name: 'Food', type: 'expense' });
  const transport = category({ id: 'c-transport', name: 'Transport', type: 'expense' });
  const salary = category({ id: 'c-salary', name: 'Salary', type: 'income' });
  const categories = [food, transport, salary];

  it('reports unused when no transaction and no recurring rule uses the category', () => {
    const plan = planCategoryDeletion({
      category: food, categories, transactions: [], recurringRules: [], budgets: [],
    });
    expect(plan).toEqual({ kind: 'unused', category: food, budget: null });
  });

  it('reports the budget of an unused category, which is deleted with it', () => {
    const foodBudget = budget({ id: 'b-food', categoryId: 'c-food' });
    const plan = planCategoryDeletion({
      category: food, categories, transactions: [], recurringRules: [rule({ categoryId: 'c-transport' })],
      budgets: [foodBudget, budget({ id: 'b-transport', categoryId: 'c-transport' })],
    });
    expect(plan.kind).toBe('unused');
    expect(plan.kind === 'unused' && plan.budget).toEqual(foodBudget);
  });

  it('reports move with the counts of what uses the category', () => {
    const foodBudget = budget({ id: 'b-food', categoryId: 'c-food' });
    const plan = planCategoryDeletion({
      category: food,
      categories,
      transactions: [
        transaction({ id: 't1', categoryId: 'c-food' }),
        transaction({ id: 't2', categoryId: 'c-food' }),
        transaction({ id: 't3', categoryId: 'c-transport' }),
      ],
      // An inactive rule still points at the category and moves with it.
      recurringRules: [
        rule({ id: 'r1', categoryId: 'c-food' }),
        rule({ id: 'r2', categoryId: 'c-food', isActive: false }),
        rule({ id: 'r3', categoryId: 'c-transport' }),
      ],
      budgets: [foodBudget],
    });
    expect(plan).toEqual({
      kind: 'move',
      category: food,
      budget: foodBudget,
      transactionCount: 2,
      recurringRuleCount: 2,
      candidates: [transport],
    });
  });

  it('offers every other category of the same type as a candidate, and no other', () => {
    const plan = planCategoryDeletion({
      category: food,
      categories,
      transactions: [transaction({ categoryId: 'c-food' })],
      recurringRules: [],
      budgets: [],
    });
    expect(plan.kind === 'move' && plan.candidates).toEqual([transport]);
    expect(plan.kind === 'move' && plan.candidates).not.toContainEqual(food);
    expect(plan.kind === 'move' && plan.candidates).not.toContainEqual(salary);
  });

  it('may offer a candidate that shares the deleted name (names are not unique)', () => {
    const twin = category({ id: 'c-twin', name: 'Food', type: 'expense' });
    const plan = planCategoryDeletion({
      category: food,
      categories: [food, twin, salary],
      transactions: [transaction({ categoryId: 'c-food' })],
      recurringRules: [],
      budgets: [],
    });
    expect(plan.kind === 'move' && plan.candidates).toEqual([twin]);
  });

  it('reports lastOfType when no other category of the same type exists, even when it is used', () => {
    const plan = planCategoryDeletion({
      category: salary,
      categories: [food, transport, salary],
      transactions: [transaction({ categoryId: 'c-salary', type: 'income' })],
      recurringRules: [rule({ categoryId: 'c-salary', type: 'income' })],
      budgets: [],
    });
    expect(plan).toEqual({ kind: 'lastOfType', category: salary });
  });

  it('reports lastOfType even when nothing uses the category', () => {
    const plan = planCategoryDeletion({
      category: salary,
      categories: [food, transport, salary],
      transactions: [],
      recurringRules: [],
      budgets: [],
    });
    expect(plan).toEqual({ kind: 'lastOfType', category: salary });
  });
});

describe('the category icon set and palette', () => {
  // The editor offers glyphs of the icon font the app already uses: Ionicons.
  const glyphMapFile = path.join(
    process.cwd(), 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json',
  );

  it('offers 24 distinct glyphs', () => {
    expect(CATEGORY_ICONS).toHaveLength(24);
    expect(new Set(CATEGORY_ICONS).size).toBe(24);
  });

  it('every glyph exists in the Ionicons glyph map', () => {
    expect(fs.existsSync(glyphMapFile)).toBe(true);
    const glyphs = JSON.parse(fs.readFileSync(glyphMapFile, 'utf8')) as Record<string, number>;
    const missing = CATEGORY_ICONS.filter((name) => !(name in glyphs));
    expect(missing).toEqual([]);
  });

  it('contains the glyph of every predefined category', () => {
    const missing = PREDEFINED_CATEGORIES.filter((c) => !CATEGORY_ICONS.includes(c.icon));
    expect(missing.map((c) => `${c.nameKey}: ${c.icon}`)).toEqual([]);
  });

  it("the palette is the predefined categories' colours, distinct, in their existing order", () => {
    const distinct = [...new Set(PREDEFINED_CATEGORIES.map((c) => c.color))];
    expect(CATEGORY_COLORS).toEqual(distinct);
    expect(new Set(CATEGORY_COLORS).size).toBe(CATEGORY_COLORS.length);
  });
});
