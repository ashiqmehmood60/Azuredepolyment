import React, { useEffect, useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import {
  CATEGORY_COLORS,
  CURRENCIES,
  CategoryBudget,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  MAX_AMOUNT,
  formatCurrency,
  formatMonthLabel,
} from '../types/expense';

interface BudgetsViewProps {
  monthKey: string;
  monthExpenses: Expense[];
  currency: CurrencyCode;
  monthlyBudget: number;
  categoryBudgets: CategoryBudget[];
  onSaveOverallBudget: (currency: CurrencyCode, monthlyBudget: number) => Promise<void>;
  onSaveCategoryBudget: (
    category: ExpenseCategory,
    limitAmount: number,
    existsAlready: boolean,
  ) => Promise<void>;
  onDeleteCategoryBudget: (category: ExpenseCategory) => Promise<void>;
}

export function BudgetsView({
  monthKey,
  monthExpenses,
  currency,
  monthlyBudget,
  categoryBudgets,
  onSaveOverallBudget,
  onSaveCategoryBudget,
  onDeleteCategoryBudget,
}: BudgetsViewProps) {
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(currency);
  const [overallInput, setOverallInput] = useState(String(monthlyBudget));
  const [savingOverall, setSavingOverall] = useState(false);
  const [overallFeedback, setOverallFeedback] = useState<string | null>(null);

  const [categoryDrafts, setCategoryDrafts] = useState<Record<string, string>>({});
  const [savingCategory, setSavingCategory] = useState<ExpenseCategory | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCurrency(currency);
    setOverallInput(String(monthlyBudget));
  }, [currency, monthlyBudget]);

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const cat of EXPENSE_CATEGORIES) {
      const existing = categoryBudgets.find((b) => b.category === cat);
      nextDrafts[cat] = existing ? String(existing.limitAmount) : '';
    }
    setCategoryDrafts(nextDrafts);
  }, [categoryBudgets]);

  const spendByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const item of monthExpenses) {
      map.set(item.category, (map.get(item.category) || 0) + item.amount);
    }
    return map;
  }, [monthExpenses]);

  const handleSaveOverall = async (e: React.FormEvent) => {
    e.preventDefault();
    setOverallFeedback(null);
    const val = Number(overallInput);
    if (!Number.isFinite(val) || val <= 0 || val > MAX_AMOUNT) {
      setOverallFeedback('Enter a monthly budget greater than 0.');
      return;
    }
    setSavingOverall(true);
    try {
      await onSaveOverallBudget(selectedCurrency, val);
      setOverallFeedback('Settings saved.');
    } catch (err) {
      setOverallFeedback(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingOverall(false);
    }
  };

  const handleSaveCat = async (category: ExpenseCategory) => {
    setCategoryError(null);
    const val = Number(categoryDrafts[category]);
    if (!Number.isFinite(val) || val <= 0 || val > MAX_AMOUNT) {
      setCategoryError(`Enter a valid cap greater than 0 for ${category}.`);
      return;
    }
    const exists = categoryBudgets.some((b) => b.category === category);
    setSavingCategory(category);
    try {
      await onSaveCategoryBudget(category, val, exists);
    } catch (err) {
      setCategoryError(err instanceof Error ? err.message : 'Unable to save category cap.');
    } finally {
      setSavingCategory(null);
    }
  };

  const handleRemoveCat = async (category: ExpenseCategory) => {
    setCategoryError(null);
    setSavingCategory(category);
    try {
      await onDeleteCategoryBudget(category);
    } finally {
      setSavingCategory(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Monthly Target & Currency */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Monthly target &amp; currency
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Controls your overall spending threshold and display currency across the ledger.
          </p>
        </div>

        <form
          onSubmit={handleSaveOverall}
          className="flex flex-col sm:flex-row sm:items-end gap-4"
        >
          <div className="w-full sm:w-44">
            <label
              htmlFor="budget-currency"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Currency
            </label>
            <select
              id="budget-currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
              className="w-full h-10 px-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-64">
            <label
              htmlFor="overall-budget"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Monthly budget limit ({selectedCurrency})
            </label>
            <input
              id="overall-budget"
              type="number"
              min="1"
              step="1"
              max={MAX_AMOUNT}
              value={overallInput}
              onChange={(e) => setOverallInput(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={savingOverall}
            className="h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savingOverall ? 'Saving...' : 'Save settings'}
          </button>

          {overallFeedback && (
            <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
              {overallFeedback}
            </span>
          )}
        </form>
      </section>

      {/* Per-Category Caps */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Category caps ({formatMonthLabel(monthKey)})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Set optional monthly spending limits per category to catch overruns early.
            </p>
          </div>
          {categoryError && (
            <span role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {categoryError}
            </span>
          )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {EXPENSE_CATEGORIES.map((category) => {
            const spent = spendByCategory.get(category) || 0;
            const savedCap = categoryBudgets.find((b) => b.category === category);
            const limit = savedCap?.limitAmount || 0;
            const pct = limit > 0 ? (spent / limit) * 100 : 0;

            const status =
              limit <= 0
                ? { text: 'No cap set', cls: 'text-slate-400 dark:text-slate-500' }
                : pct > 100
                  ? { text: 'Over budget', cls: 'text-red-600 dark:text-red-400' }
                  : pct >= 80
                    ? { text: 'Approaching limit', cls: 'text-amber-600 dark:text-amber-400' }
                    : { text: 'On track', cls: 'text-emerald-700 dark:text-emerald-400' };

            return (
              <div
                key={category}
                className="px-5 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
              >
                <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[category] }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {category}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Spent: {formatCurrency(spent, currency)}
                      {limit > 0 ? ` / ${formatCurrency(limit, currency)}` : ''}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={`font-medium ${status.cls}`}>{status.text}</span>
                    {limit > 0 && (
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {pct.toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${limit > 0 ? Math.min(pct, 100) : 0}%` }}
                      className={`h-full transition-all duration-200 ${
                        pct > 100
                          ? 'bg-red-600 dark:bg-red-500'
                          : pct >= 80
                            ? 'bg-amber-500'
                            : 'bg-teal-700 dark:bg-teal-500'
                      }`}
                    />
                  </div>
                </div>

                <div className="lg:col-span-4 flex items-center justify-end gap-2">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    max={MAX_AMOUNT}
                    aria-label={`${category} monthly cap`}
                    value={categoryDrafts[category] ?? ''}
                    onChange={(e) =>
                      setCategoryDrafts((prev) => ({
                        ...prev,
                        [category]: e.target.value,
                      }))
                    }
                    placeholder="Cap amount"
                    className="w-32 h-9 px-3 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={savingCategory === category}
                    onClick={() => handleSaveCat(category)}
                    aria-label={`Save cap for ${category}`}
                    className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Set</span>
                  </button>
                  {savedCap && (
                    <button
                      type="button"
                      disabled={savingCategory === category}
                      onClick={() => handleRemoveCat(category)}
                      aria-label={`Remove cap for ${category}`}
                      className="h-9 p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
