import { create } from 'zustand';
import {
  Account, Budget, Category, RecurringRule, Transaction, Transfer,
} from '@/domain/types';
import * as repo from '@/db/repositories';
import { computeBalance, totalBalance, validateTransfer } from '@/domain/accounts';
import { validateTransaction, TransactionInput, ValidationErrorKey } from '@/domain/transactions';
import {
  materializeDue, skipOccurrence as skipOccurrenceDomain, unskipOccurrence as unskipOccurrenceDomain,
} from '@/domain/recurring';
import {
  applyCategoryEdit, planCategoryDeletion, CategoryDeleteOutcome, CategoryEdit, CategoryEditResult,
  CategoryMoveOutcome,
} from '@/domain/categories';
import { startOfDayISO } from '@/domain/dates';
import {
  removeAllTransactionsWithBackup, restoreLatestBackup, RemoveAllOutcome, RestoreOutcome,
} from '@/services/backup';

interface DataState {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  transfers: Transfer[];
  budgets: Budget[];
  recurringRules: RecurringRule[];
  loaded: boolean;

  load: () => void;
  reload: () => void;

  balanceOf: (accountId: string) => number;
  totalBalance: () => number;

  addTransaction: (input: TransactionInput) => { ok: true; transaction: Transaction } | { ok: false; error: ValidationErrorKey };
  updateTransaction: (id: string, input: TransactionInput) => { ok: true } | { ok: false; error: ValidationErrorKey };
  removeTransaction: (id: string) => void;

  addAccount: (a: Omit<Account, 'id' | 'createdAt'>) => Account;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  reassignAndDeleteAccount: (fromId: string, toId: string) => void;
  removeAccount: (id: string) => { ok: true } | { ok: false; error: ValidationErrorKey };

  addTransfer: (t: { fromAccountId: string; toAccountId: string; amount: number; note: string; date: string }) => { ok: true } | { ok: false; error: ValidationErrorKey };

  addCategory: (c: Omit<Category, 'id' | 'createdAt' | 'isPredefined'>) => Category;
  /** Rename and restyle a category; a new name makes it a custom one. */
  updateCategory: (id: string, edit: CategoryEdit) => CategoryEditResult;
  /** Delete a category nothing uses (its budget goes with it). Refuses to guess: see the plan. */
  deleteCategory: (id: string) => CategoryDeleteOutcome;
  /** Move a category's transactions and recurring rules to another of the same type, then delete it. */
  moveCategoryAndDelete: (fromId: string, toId: string) => CategoryMoveOutcome;

  upsertBudget: (b: { id?: string; categoryId: string; amount: number }) => void;
  removeBudget: (id: string) => void;

  addRecurringRule: (r: Omit<RecurringRule, 'id' | 'createdAt' | 'updatedAt'>) => RecurringRule;
  updateRecurringRule: (id: string, patch: Partial<RecurringRule>) => void;
  removeRecurringRule: (id: string) => void;
  skipRecurringOccurrence: (ruleId: string, dateISO: string) => void;
  /** Undo a skip: the date is due again. */
  unskipRecurringOccurrence: (ruleId: string, dateISO: string) => void;

  /** Auto-post overdue recurring rules; call on app start. Returns number posted. */
  materializeRecurring: () => number;

  /**
   * Save a backup in the app's documents folder under `backupName`, then remove
   * every transaction and transfer. Nothing is removed when the backup fails.
   */
  removeAllTransactions: (backupName: string) => Promise<RemoveAllOutcome>;
  /** Replace all data with the newest backup in the documents folder (the JSON import's path). */
  restoreLastBackup: () => Promise<RestoreOutcome>;
}

/**
 * Cancel a budget's alert once the budget is gone. The dynamic import keeps the
 * notifications module out of the store's own graph until a budget actually goes.
 */
function cancelBudgetAlertSoon(budgetId: string): void {
  void import('@/services/budgetAlerts').then((m) => m.cancelBudgetAlert(budgetId));
}

export const useDataStore = create<DataState>((set, get) => ({
  accounts: [],
  categories: [],
  transactions: [],
  transfers: [],
  budgets: [],
  recurringRules: [],
  loaded: false,

  load: () => {
    repo.seedPredefinedCategoriesIfEmpty();
    get().reload();
  },
  reload: () => {
    set({
      accounts: repo.listAccounts(),
      categories: repo.listCategories(),
      transactions: repo.listTransactions(),
      transfers: repo.listTransfers(),
      budgets: repo.listBudgets(),
      recurringRules: repo.listRecurringRules(),
      loaded: true,
    });
  },

  balanceOf: (accountId) => {
    const { accounts, transactions, transfers } = get();
    const account = accounts.find((a) => a.id === accountId);
    return account ? computeBalance(account, transactions, transfers) : 0;
  },
  totalBalance: () => {
    const { accounts, transactions, transfers } = get();
    return totalBalance(accounts, transactions, transfers);
  },

  addTransaction: (input) => {
    const { accounts, categories } = get();
    const validation = validateTransaction(input, accounts, categories);
    if (!validation.ok) return validation;
    const transaction = repo.insertTransaction({ ...input, recurringRuleId: null });
    set((s) => ({ transactions: [transaction, ...s.transactions] }));
    return { ok: true, transaction };
  },
  updateTransaction: (id, input) => {
    const { accounts, categories } = get();
    const validation = validateTransaction(input, accounts, categories);
    if (!validation.ok) return validation;
    repo.updateTransaction(id, input);
    get().reload();
    return { ok: true };
  },
  removeTransaction: (id) => {
    repo.deleteTransaction(id);
    set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }));
  },

  addAccount: (a) => {
    const account = repo.insertAccount(a);
    set((s) => ({ accounts: [...s.accounts, account] }));
    return account;
  },
  updateAccount: (id, patch) => {
    repo.updateAccount(id, patch);
    set((s) => ({ accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
  },
  reassignAndDeleteAccount: (fromId, toId) => {
    repo.reassignAndDeleteAccount(fromId, toId);
    set((s) => ({ accounts: s.accounts.filter((a) => a.id !== fromId) }));
    get().reload();
  },
  removeAccount: (id) => {
    const result = repo.deleteAccountIfEmpty(id);
    if (result.ok) set((s) => ({ accounts: s.accounts.filter((a) => a.id !== id) }));
    return result;
  },

  addTransfer: (t) => {
    const { accounts } = get();
    const validation = validateTransfer(
      accounts.find((a) => a.id === t.fromAccountId),
      accounts.find((a) => a.id === t.toAccountId),
      t.amount,
    );
    if (!validation.ok) return validation;
    const transfer = repo.insertTransfer(t);
    set((s) => ({ transfers: [transfer, ...s.transfers] }));
    return { ok: true };
  },

  addCategory: (c) => {
    const category = repo.insertCategory(c);
    set((s) => ({ categories: [...s.categories, category] }));
    return category;
  },
  updateCategory: (id, edit) => {
    const current = get().categories.find((c) => c.id === id);
    if (!current) return { ok: false, error: 'notFound' };
    const result = applyCategoryEdit(current, edit);
    if (!result.ok) return result;
    const { name, nameKey, icon, color } = result.category;
    repo.updateCategory(id, { name, nameKey, icon, color });
    set((s) => ({ categories: s.categories.map((c) => (c.id === id ? result.category : c)) }));
    return result;
  },
  deleteCategory: (id) => {
    const { categories, transactions, recurringRules, budgets } = get();
    const category = categories.find((c) => c.id === id);
    if (!category) return { plan: null, deleted: false };
    const plan = planCategoryDeletion({ category, categories, transactions, recurringRules, budgets });
    // Only a category nothing uses can be deleted here; a used one needs a target.
    if (plan.kind !== 'unused') return { plan, deleted: false };
    const { deletedBudgetId } = repo.deleteCategory(id);
    get().reload();
    if (deletedBudgetId) cancelBudgetAlertSoon(deletedBudgetId);
    return { plan, deleted: true };
  },
  moveCategoryAndDelete: (fromId, toId) => {
    const result = repo.moveCategoryActivityAndDelete(fromId, toId);
    if (!result.ok) return result;
    get().reload();
    if (result.deletedBudgetId) cancelBudgetAlertSoon(result.deletedBudgetId);
    return { ok: true };
  },

  upsertBudget: (b) => {
    repo.upsertBudget(b);
    get().reload();
  },
  removeBudget: (id) => {
    repo.deleteBudget(id);
    set((s) => ({ budgets: s.budgets.filter((x) => x.id !== id) }));
    cancelBudgetAlertSoon(id);
  },

  addRecurringRule: (r) => {
    const rule = repo.insertRecurringRule(r);
    set((s) => ({ recurringRules: [...s.recurringRules, rule] }));
    return rule;
  },
  updateRecurringRule: (id, patch) => {
    repo.updateRecurringRule(id, patch);
    set((s) => ({ recurringRules: s.recurringRules.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  },
  removeRecurringRule: (id) => {
    repo.deleteRecurringRule(id);
    set((s) => ({ recurringRules: s.recurringRules.filter((r) => r.id !== id) }));
  },
  skipRecurringOccurrence: (ruleId, dateISO) => {
    const { recurringRules } = get();
    const rule = recurringRules.find((r) => r.id === ruleId);
    if (!rule) return;
    const updated = skipOccurrenceDomain(rule, dateISO);
    get().updateRecurringRule(ruleId, { skippedDates: updated.skippedDates });
  },
  unskipRecurringOccurrence: (ruleId, dateISO) => {
    const { recurringRules } = get();
    const rule = recurringRules.find((r) => r.id === ruleId);
    if (!rule) return;
    const updated = unskipOccurrenceDomain(rule, dateISO);
    get().updateRecurringRule(ruleId, { skippedDates: updated.skippedDates });
  },

  materializeRecurring: () => {
    const { recurringRules } = get();
    const today = startOfDayISO(new Date());
    let posted = 0;
    for (const rule of recurringRules) {
      if (!rule.isActive) continue;
      const result = materializeDue(rule, today);
      if (result.postDates.length === 0) continue;
      for (const t of result.transactions) {
        repo.insertTransaction(t);
        posted += 1;
      }
      repo.updateRecurringRule(rule.id, { nextDueDate: result.updatedRule.nextDueDate });
    }
    if (posted > 0) {
      set({ transactions: repo.listTransactions(), recurringRules: repo.listRecurringRules() });
    }
    return posted;
  },

  removeAllTransactions: async (backupName) => {
    const outcome = await removeAllTransactionsWithBackup(backupName);
    // Everything it touches is a list this store holds, so a reload is the refresh.
    if (outcome.ok) get().reload();
    return outcome;
  },
  restoreLastBackup: async () => {
    const outcome = await restoreLatestBackup();
    if (outcome.ok) get().reload();
    return outcome;
  },
}));
