import React, { useMemo, useState } from 'react';
import { ArrowRight, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  CATEGORY_COLORS,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
} from '../types/expense';
import { QuickAddBar } from './QuickAddBar';
import { SpendingCharts } from './SpendingCharts';

interface OverviewViewProps {
  monthKey: string;
  monthExpenses: Expense[];
  allExpensesCount: number;
  loading: boolean;
  currency: CurrencyCode;
  monthlyBudget: number;
  seedingSample: boolean;
  onQuickAdd: (input: ExpenseInput) => Promise<void>;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onOpenNewModal: () => void;
  onNavigateTransactions: (category?: ExpenseCategory) => void;
  onLoadSampleMonth: () => Promise<void>;
}

export function OverviewView({
  monthKey,
  monthExpenses,
  allExpensesCount,
  loading,
  currency,
  monthlyBudget,
  seedingSample,
  onQuickAdd,
  onEditExpense,
  onDeleteExpense,
  onOpenNewModal,
  onNavigateTransactions,
  onLoadSampleMonth,
}: OverviewViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const totalSpent = useMemo(
    () => monthExpenses.reduce((sum, item) => sum + item.amount, 0),
    [monthExpenses],
  );

  const remaining = monthlyBudget - totalSpent;
  const budgetPct = monthlyBudget > 0 ? (totalSpent / monthlyBudget) * 100 : 0;

  const dailyAverage = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    const now = new Date();
    const isCurrentMonth =
      y === now.getFullYear() && m === now.getMonth() + 1;
    const daysElapsed = isCurrentMonth
      ? Math.max(now.getDate(), 1)
      : y && m
        ? new Date(y, m, 0).getDate()
        : 30;
    return totalSpent / daysElapsed;
  }, [monthKey, totalSpent]);

  const budgetStatus =
    budgetPct > 100
      ? { label: 'Over budget', tone: 'text-red-600 dark:text-red-400' }
      : budgetPct >= 80
        ? { label: 'Approaching limit', tone: 'text-amber-600 dark:text-amber-400' }
        : { label: 'On track', tone: 'text-emerald-700 dark:text-emerald-400' };

  const recentExpenses = useMemo(() => monthExpenses.slice(0, 6), [monthExpenses]);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteExpense(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-column KPI Strip */}
      <section
        aria-label="Monthly summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total spent ({formatMonthLabel(monthKey)})
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {loading ? '—' : formatCurrency(totalSpent, currency)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">{monthExpenses.length}</span>{' '}
            {monthExpenses.length === 1 ? 'transaction' : 'transactions'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Monthly budget
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatCurrency(monthlyBudget, currency)}
          </div>
          <div className={`mt-1.5 text-xs font-medium ${budgetStatus.tone}`}>
            {budgetStatus.label} ·{' '}
            <span className="font-mono tabular-nums">{budgetPct.toFixed(0)}%</span> used
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {remaining >= 0 ? 'Remaining allowance' : 'Over budget by'}
          </div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
              remaining >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {loading ? '—' : formatCurrency(Math.abs(remaining), currency)}
          </div>
          <div className="mt-2 w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              style={{ width: `${Math.min(budgetPct, 100)}%` }}
              className={`h-full transition-all duration-200 ${
                budgetPct > 100
                  ? 'bg-red-600 dark:bg-red-500'
                  : budgetPct >= 80
                    ? 'bg-amber-500'
                    : 'bg-teal-700 dark:bg-teal-500'
              }`}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily average
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {loading ? '—' : formatCurrency(dailyAverage, currency)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Per active day in period
          </div>
        </div>
      </section>

      {/* First-time empty helper if the entire ledger has 0 entries */}
      {!loading && allExpensesCount === 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Start your expense ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
              Add your first expense using the quick entry bar below, or populate sample entries for{' '}
              {formatMonthLabel(monthKey)} to explore charts and category budgets right away.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={seedingSample}
              onClick={onLoadSampleMonth}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seedingSample ? 'Loading sample...' : 'Load sample month'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenNewModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New expense</span>
            </button>
          </div>
        </section>
      )}

      {/* Quick Inline Add Bar */}
      <QuickAddBar currency={currency} onAdd={onQuickAdd} />

      {/* Analytics Row */}
      <SpendingCharts
        expenses={monthExpenses}
        monthKey={monthKey}
        currency={currency}
        onSelectCategory={(cat) => onNavigateTransactions(cat)}
      />

      {/* Recent Transactions */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent expenses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Latest entries recorded for {formatMonthLabel(monthKey)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTransactions()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View all transactions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : recentExpenses.length === 0 ? (
          <div className="py-10 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No transactions recorded in {formatMonthLabel(monthKey)}. Use the quick entry bar above to log one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Date</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {recentExpenses.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-5 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatShortDate(item.date)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                        />
                        {item.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatCurrency(item.amount, currency)}
                    </td>
                    <td className="py-2.5 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleConfirmDelete(item.id)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors cursor-pointer"
                          >
                            {deletingId === item.id ? 'Removing...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditExpense(item)}
                            aria-label={`Edit ${item.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
