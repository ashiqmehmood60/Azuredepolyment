import React, { useMemo, useState } from 'react';
import {
  CATEGORY_COLORS,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  formatCurrency,
} from '../types/expense';

interface SpendingChartsProps {
  expenses: Expense[];
  monthKey: string;
  currency: CurrencyCode;
  onSelectCategory?: (category: ExpenseCategory) => void;
}

export function SpendingCharts({
  expenses,
  monthKey,
  currency,
  onSelectCategory,
}: SpendingChartsProps) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<ExpenseCategory | null>(null);

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses],
  );

  const categoryRows = useMemo(() => {
    const map = new Map<ExpenseCategory, { total: number; count: number }>();
    for (const item of expenses) {
      const existing = map.get(item.category) || { total: 0, count: 0 };
      existing.total += item.amount;
      existing.count += 1;
      map.set(item.category, existing);
    }
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        total: stats.total,
        count: stats.count,
        share: totalSpent > 0 ? (stats.total / totalSpent) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [expenses, totalSpent]);

  const dailyBars = useMemo(() => {
    const [yearStr, monthStr] = monthKey.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const daysInMonth = year && month ? new Date(year, month, 0).getDate() : 31;

    const totals = new Array<number>(daysInMonth).fill(0);
    const counts = new Array<number>(daysInMonth).fill(0);

    for (const item of expenses) {
      const dayNum = Number(item.date.slice(8, 10));
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        totals[dayNum - 1] += item.amount;
        counts[dayNum - 1] += 1;
      }
    }

    const maxDaily = Math.max(...totals, 1);
    return totals.map((amount, idx) => ({
      day: idx + 1,
      amount,
      count: counts[idx],
      heightPct: amount > 0 ? Math.max((amount / maxDaily) * 100, 6) : 0,
    }));
  }, [expenses, monthKey]);

  const activeDayInfo = hoveredDay !== null ? dailyBars[hoveredDay - 1] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Category Distribution */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Spending by category
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any category row to filter the ledger
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {categoryRows.length} {categoryRows.length === 1 ? 'category' : 'categories'}
          </span>
        </div>

        {categoryRows.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-500 dark:text-slate-400">
            No category spending recorded for this month yet.
          </div>
        ) : (
          <>
            {/* Segmented proportion strip */}
            <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden flex mb-5">
              {categoryRows.map((row) => (
                <div
                  key={row.category}
                  style={{
                    width: `${row.share}%`,
                    backgroundColor: CATEGORY_COLORS[row.category],
                    opacity:
                      hoveredCategory && hoveredCategory !== row.category ? 0.35 : 1,
                  }}
                  onMouseEnter={() => setHoveredCategory(row.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  title={`${row.category}: ${formatCurrency(row.total, currency)} (${row.share.toFixed(1)}%)`}
                  className="h-full transition-opacity duration-150"
                />
              ))}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {categoryRows.map((row) => (
                <button
                  key={row.category}
                  type="button"
                  onClick={() => onSelectCategory?.(row.category)}
                  onMouseEnter={() => setHoveredCategory(row.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[row.category] }}
                    />
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {row.category}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      · {row.count} {row.count === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 w-12 text-right">
                      {row.share.toFixed(1)}%
                    </span>
                    <span className="text-sm font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 w-24 text-right">
                      {formatCurrency(row.total, currency)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Daily Spending Trend */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daily spend trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hover any day column to inspect totals
            </p>
          </div>
          <div className="text-right min-h-[34px]">
            {activeDayInfo ? (
              <div>
                <div className="text-xs font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {monthKey}-{String(activeDayInfo.day).padStart(2, '0')} ·{' '}
                  {formatCurrency(activeDayInfo.amount, currency)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {activeDayInfo.count}{' '}
                  {activeDayInfo.count === 1 ? 'transaction' : 'transactions'}
                </div>
              </div>
            ) : (
              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Peak day:{' '}
                {formatCurrency(
                  Math.max(...dailyBars.map((d) => d.amount), 0),
                  currency,
                )}
              </div>
            )}
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-500 dark:text-slate-400">
            Daily bars appear once expenses are added to this month.
          </div>
        ) : (
          <div>
            <div
              className="h-44 flex items-end gap-1 pt-4 border-b border-slate-200 dark:border-slate-800"
              onMouseLeave={() => setHoveredDay(null)}
            >
              {dailyBars.map((bar) => (
                <div
                  key={bar.day}
                  onMouseEnter={() => setHoveredDay(bar.day)}
                  className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
                >
                  <div
                    style={{ height: `${bar.heightPct}%` }}
                    className={`w-full rounded-t-xs transition-colors duration-150 ${
                      bar.amount === 0
                        ? 'bg-transparent'
                        : hoveredDay === bar.day
                          ? 'bg-teal-600 dark:bg-teal-400'
                          : 'bg-teal-700/80 dark:bg-teal-500/75'
                    }`}
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 mt-2">
              <span>Day 1</span>
              <span>Day 10</span>
              <span>Day 20</span>
              <span>Day {dailyBars.length}</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
