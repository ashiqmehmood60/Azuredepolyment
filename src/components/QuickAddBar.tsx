import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseInput,
  MAX_AMOUNT,
  MAX_TITLE_LENGTH,
  PAYMENT_METHODS,
  PaymentMethod,
  getTodayDateString,
} from '../types/expense';

interface QuickAddBarProps {
  currency: CurrencyCode;
  defaultDate?: string;
  onAdd: (input: ExpenseInput) => Promise<void>;
}

export function QuickAddBar({ currency, defaultDate, onAdd }: QuickAddBarProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Dining');
  const [date, setDate] = useState(defaultDate || getTodayDateString());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!title.trim()) {
      setError('Enter a short description.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > MAX_AMOUNT) {
      setError('Enter a valid amount greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      await onAdd({
        title: title.trim(),
        amount: parsedAmount,
        category,
        date,
        paymentMethod,
        notes: '',
      });
      setTitle('');
      setAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Quick add expense"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-4 mb-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Quick log expense
        </h2>
        {error && (
          <span role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4">
          <label htmlFor="quick-title" className="sr-only">
            Description
          </label>
          <input
            id="quick-title"
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Merchant or description (e.g. Trader Joe's)"
            className="w-full h-10 px-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="quick-amount" className="sr-only">
            Amount ({currency})
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500 dark:text-slate-400 select-none">
              {currency}
            </span>
            <input
              id="quick-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={MAX_AMOUNT}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-10 pl-11 pr-3 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="quick-category" className="sr-only">
            Category
          </label>
          <select
            id="quick-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            className="w-full h-10 px-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700 dark:focus:border-teal-500"
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="quick-date" className="sr-only">
            Date
          </label>
          <input
            id="quick-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-2 flex items-center gap-2">
          <label htmlFor="quick-payment" className="sr-only">
            Payment method
          </label>
          <select
            id="quick-payment"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            className="w-full lg:hidden h-10 px-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
          >
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{submitting ? 'Saving...' : 'Add'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
