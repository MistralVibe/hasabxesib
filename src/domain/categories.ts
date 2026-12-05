import { Budget, Category, RecurringRule, Transaction } from './types';

// Category rules and the deletion plan (ticket 01 of v2). Pure: no database, no
// i18n. A category's type never changes; a rename makes a predefined category a
// custom one (GLOSSARY: custom categories carry `nameKey: null` and are shown as
// typed in every language).

/** Longest category name the field accepts, in characters. */
export const CATEGORY_NAME_MAX_LENGTH = 40;

/**
 * Why a name is not accepted. Machine reasons, not dictionary keys: the editor's
 * field enforces the rule (maxLength), so a screen only needs `required`, which
 * the dictionaries already carry as `errors.required`.
 */
export type CategoryNameError = 'required' | 'tooLong';

export type CategoryNameCheck = { ok: true; name: string } | { ok: false; error: CategoryNameError };

/** Trim a typed category name and check it against the name rule. */
export function validateCategoryName(raw: string): CategoryNameCheck {
  const name = raw.trim();
  if (name.length === 0) return { ok: false, error: 'required' };
  if (name.length > CATEGORY_NAME_MAX_LENGTH) return { ok: false, error: 'tooLong' };
  return { ok: true, name };
}

/**
 * What the editor lets a user change. A field left out keeps its current value:
 * an icon-only or colour-only edit must not touch the translated name, so only a
 * supplied `name` can clear it.
 */
export interface CategoryEdit {
  name?: string;
  icon?: string;
  color?: string;
}

export type CategoryEditError = CategoryNameError | 'notFound';

export type CategoryEditResult =
  | { ok: true; category: Category }
  | { ok: false; error: CategoryEditError };

/**
 * Apply an edit to a category. A supplied name that differs from the current one
 * clears the translated-name key, so the typed name is shown as typed in every
 * language; an icon-only or colour-only edit keeps it. The type never changes,
 * and `isPredefined` records where the category came from, so it stays as seeded.
 */
export function applyCategoryEdit(category: Category, edit: CategoryEdit): CategoryEditResult {
  let name = category.name;
  let nameKey = category.nameKey;
  if (edit.name !== undefined) {
    const checked = validateCategoryName(edit.name);
    if (!checked.ok) return checked;
    name = checked.name;
    if (name !== category.name) nameKey = null;
  }
  return {
    ok: true,
    category: {
      ...category,
      name,
      nameKey,
      icon: edit.icon ?? category.icon,
      color: edit.color ?? category.color,
    },
  };
}

/** Why a move-and-delete changed nothing. Machine reasons; the screen only offers valid candidates. */
export type CategoryMoveRefusal = 'notFound' | 'typeMismatch' | 'sameCategory';

export type CategoryMoveOutcome = { ok: true } | { ok: false; reason: CategoryMoveRefusal };

export interface CategoryDeletionInput {
  category: Category;
  /** Every category, in the order the Categories screen lists them. */
  categories: Category[];
  transactions: Transaction[];
  recurringRules: RecurringRule[];
  budgets: Budget[];
}

export type CategoryDeletionPlan =
  | { kind: 'lastOfType'; category: Category }
  | { kind: 'unused'; category: Category; budget: Budget | null }
  | {
    kind: 'move';
    category: Category;
    /** The category's budget, deleted with it. */
    budget: Budget | null;
    transactionCount: number;
    recurringRuleCount: number;
    /** Every other category of the same type, in the list's order. */
    candidates: Category[];
  };

/**
 * What deleting a category would do to the user's data. `lastOfType` means no
 * other category of the type exists, so the category can never be deleted; it
 * wins over every other outcome, used or not.
 */
export function planCategoryDeletion(input: CategoryDeletionInput): CategoryDeletionPlan {
  const { category, categories, transactions, recurringRules, budgets } = input;
  const candidates = categories.filter((c) => c.id !== category.id && c.type === category.type);
  if (candidates.length === 0) return { kind: 'lastOfType', category };

  const budget = budgets.find((b) => b.categoryId === category.id) ?? null;
  const transactionCount = transactions.filter((t) => t.categoryId === category.id).length;
  const recurringRuleCount = recurringRules.filter((r) => r.categoryId === category.id).length;
  if (transactionCount === 0 && recurringRuleCount === 0) return { kind: 'unused', category, budget };

  return { kind: 'move', category, budget, transactionCount, recurringRuleCount, candidates };
}

/** The outcome of the store's delete action: the plan, and whether the category is gone. */
export interface CategoryDeleteOutcome {
  /** null when the category is not in the list any more. */
  plan: CategoryDeletionPlan | null;
  /** True only when the category and its budget were deleted; `move` and `lastOfType` change nothing. */
  deleted: boolean;
}
