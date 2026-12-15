import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PieChart,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  buildSampleExpenses,
  createExpense,
  deleteExpense,
  ensureUserSettings,
  removeCategoryBudget,
  seedSampleMonthToFirestore,
  updateExpense,
  updateUserBudgetSettings,
  upsertCategoryBudget,
} from './lib/expenseService';
import {
  CategoryBudget,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  UserSettings,
  categoryToId,
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
} from './types/expense';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ErrorBoundary } from './components/ErrorBoundary';

type ActiveTab = 'overview' | 'transactions' | 'budgets';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [darkMode, setDarkMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [transactionCategoryJump, setTransactionCategoryJump] = useState<
    ExpenseCategory | 'All'
  >('All');

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);

  // Demo-mode local state (only used when user explicitly enters local preview before Google sign-in)
  const [demoSettings, setDemoSettings] = useState<UserSettings>({
    ownerId: 'demo',
    displayName: 'Local Preview',
    email: 'preview@local',
    currency: 'USD',
    monthlyBudget: 3000,
  });
  const [demoExpenses, setDemoExpenses] = useState<Expense[]>(() =>
    buildSampleExpenses(getCurrentMonthKey()).map((item, idx) => ({
      id: `demo_${idx + 1}`,
      ownerId: 'demo',
      ...item,
    })),
  );
  const [demoCategoryBudgets, setDemoCategoryBudgets] = useState<CategoryBudget[]>([
    { id: 'housing', ownerId: 'demo', category: 'Housing', limitAmount: 1500 },
    { id: 'food_and_dining', ownerId: 'demo', category: 'Food & Dining', limitAmount: 450 },
    { id: 'transport', ownerId: 'demo', category: 'Transport', limitAmount: 180 },
    { id: 'utilities', ownerId: 'demo', category: 'Utilities', limitAmount: 160 },
  ]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setDemoMode(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid || !user) {
      setSettings(null);
      setExpenses([]);
      setCategoryBudgets([]);
      return;
    }

    let cancelled = false;
    let unsubSettings: (() => void) | undefined;
    let unsubExpenses: (() => void) | undefined;
    let unsubBudgets: (() => void) | undefined;

    setDataLoading(true);

    ensureUserSettings(user)
      .then((initial) => {
        if (cancelled) return;
        setSettings(initial);

        const settingsPath = `users/${uid}`;
        unsubSettings = onSnapshot(
          doc(db, 'users', uid),
          (docSnap) => {
            if (docSnap.exists()) {
              setSettings(docSnap.data() as UserSettings);
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, settingsPath);
          },
        );

        const expensesPath = `users/${uid}/expenses`;
        const expensesQuery = query(
          collection(db, expensesPath),
          where('ownerId', '==', uid),
          limit(500),
        );
        unsubExpenses = onSnapshot(
          expensesQuery,
          (snapshot) => {
            const items: Expense[] = snapshot.docs.map((docSnap) => {
              const data = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: data.ownerId,
                title: data.title,
                amount: data.amount,
                category: data.category,
                date: data.date,
                paymentMethod: data.paymentMethod,
                notes: data.notes || '',
                createdAt: data.createdAt,
                updatedAt: data.updatedAt,
              };
            });
            items.sort((a, b) => b.date.localeCompare(a.date));
            setExpenses(items);
            setDataLoading(false);
          },
          (error) => {
            setDataLoading(false);
            handleFirestoreError(error, OperationType.LIST, expensesPath);
          },
        );

        const budgetsPath = `users/${uid}/categoryBudgets`;
        const budgetsQuery = query(
          collection(db, budgetsPath),
          where('ownerId', '==', uid),
          limit(50),
        );
        unsubBudgets = onSnapshot(
          budgetsQuery,
          (snapshot) => {
            const caps: CategoryBudget[] = snapshot.docs.map((docSnap) => {
              const data = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: data.ownerId,
                category: data.category,
                limitAmount: data.limitAmount,
                updatedAt: data.updatedAt,
              };
            });
            setCategoryBudgets(caps);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, budgetsPath);
          },
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setDataLoading(false);
          setAuthError(err instanceof Error ? err.message : 'Unable to load account.');
        }
      });

    return () => {
      cancelled = true;
      unsubSettings?.();
      unsubExpenses?.();
      unsubBudgets?.();
    };
  }, [authReady, uid, user]);

  const activeSettings = demoMode ? demoSettings : settings;
  const activeExpenses = demoMode ? demoExpenses : expenses;
  const activeCategoryBudgets = demoMode ? demoCategoryBudgets : categoryBudgets;

  const currency: CurrencyCode = activeSettings?.currency || 'USD';
  const monthlyBudget = activeSettings?.monthlyBudget || 3000;

  const monthExpenses = useMemo(
    () => activeExpenses.filter((item) => item.date.startsWith(selectedMonth)),
    [activeExpenses, selectedMonth],
  );

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (demoMode) {
      setDemoMode(false);
      return;
    }
    await signOutUser();
  };

  const handleAddOrUpdateExpense = async (input: ExpenseInput, expenseId?: string) => {
    if (demoMode) {
      if (expenseId) {
        setDemoExpenses((prev) =>
          prev
            .map((item) => (item.id === expenseId ? { ...item, ...input } : item))
            .sort((a, b) => b.date.localeCompare(a.date)),
        );
      } else {
        const newItem: Expense = {
          id: `demo_${Date.now()}`,
          ownerId: 'demo',
          ...input,
        };
        setDemoExpenses((prev) =>
          [newItem, ...prev].sort((a, b) => b.date.localeCompare(a.date)),
        );
      }
      return;
    }
    if (!uid) return;
    if (expenseId) {
      await updateExpense(uid, expenseId, input);
    } else {
      await createExpense(uid, input);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (demoMode) {
      setDemoExpenses((prev) => prev.filter((item) => item.id !== expenseId));
      return;
    }
    if (!uid) return;
    await deleteExpense(uid, expenseId);
  };

  const handleSaveOverallBudget = async (
    nextCurrency: CurrencyCode,
    nextBudget: number,
  ) => {
    if (demoMode) {
      setDemoSettings((prev) => ({
        ...prev,
        currency: nextCurrency,
        monthlyBudget: nextBudget,
      }));
      return;
    }
    if (!uid) return;
    await updateUserBudgetSettings(uid, nextCurrency, nextBudget);
    setSettings((prev) =>
      prev ? { ...prev, currency: nextCurrency, monthlyBudget: nextBudget } : prev,
    );
  };

  const handleSaveCategoryBudget = async (
    category: ExpenseCategory,
    limitAmount: number,
    existsAlready: boolean,
  ) => {
    if (demoMode) {
      const id = categoryToId(category);
      setDemoCategoryBudgets((prev) => {
        const filtered = prev.filter((b) => b.category !== category);
        return [...filtered, { id, ownerId: 'demo', category, limitAmount }];
      });
      return;
    }
    if (!uid) return;
    await upsertCategoryBudget(uid, category, limitAmount, existsAlready);
  };

  const handleDeleteCategoryBudget = async (category: ExpenseCategory) => {
    if (demoMode) {
      setDemoCategoryBudgets((prev) => prev.filter((b) => b.category !== category));
      return;
    }
    if (!uid) return;
    await removeCategoryBudget(uid, category);
  };

  const handleLoadSampleMonth = async () => {
    if (demoMode) return;
    if (!uid) return;
    setSeedingSample(true);
    try {
      await seedSampleMonthToFirestore(uid, selectedMonth);
    } finally {
      setSeedingSample(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Loading ClearLedger...
        </div>
      </div>
    );
  }

  // Welcome / Sign-In Gate when not signed in and not in local demo
  if (!user && !demoMode) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <header className="w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap shrink-0">
            ClearLedger
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle color theme"
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Track daily expenses and monthly budgets without spreadsheet friction
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Log transactions in seconds, monitor category spending limits, and export clean CSV ledgers. Sign in with Google to save your records securely to the cloud, or open an interactive local preview.
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-4 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg"
              >
                {authError}
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoMode(true)}
                className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try interactive preview
              </button>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4 text-xs text-slate-500 dark:text-slate-400">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Quick entry</div>
                <div className="mt-0.5">Inline logging &amp; notes</div>
              </div>
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Category caps</div>
                <div className="mt-0.5">Per-category limits</div>
              </div>
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">CSV export</div>
                <div className="mt-0.5">Instant filtered download</div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'transactions',
      label: 'Transactions',
      icon: <ListOrdered className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'budgets',
      label: 'Budgets',
      icon: <PieChart className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleOpenNew = () => {
    setEditingExpense(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setModalOpen(true);
  };

  const pageTitle =
    activeTab === 'overview'
      ? 'Overview'
      : activeTab === 'transactions'
        ? 'Transactions'
        : 'Budgets & settings';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="px-6 h-16 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap shrink-0">
            ClearLedger
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'transactions') {
                    setTransactionCategoryJump('All');
                  }
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {demoMode && (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in to save to cloud</span>
            </button>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {activeSettings?.displayName || user?.displayName || 'Local Preview'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {demoMode ? 'Local preview session' : user?.email}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label="Toggle color theme"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label={demoMode ? 'Exit preview' : 'Sign out'}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display">
                ClearLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-500 dark:text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'transactions') {
                        setTransactionCategoryJump('All');
                      }
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              {demoMode && (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in to save to cloud</span>
                </button>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {activeSettings?.displayName || 'Account'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDarkMode((prev) => !prev)}
                    aria-label="Toggle color theme"
                    className="p-1.5 text-slate-500 dark:text-slate-400"
                  >
                    {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    aria-label="Sign out"
                    className="p-1.5 text-slate-500 dark:text-slate-400"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
                Ledger
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Month switcher */}
            <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                aria-label="Previous month"
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                aria-label="Next month"
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New expense</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6">
          {activeTab === 'overview' && (
            <OverviewView
              monthKey={selectedMonth}
              monthExpenses={monthExpenses}
              allExpensesCount={activeExpenses.length}
              loading={dataLoading}
              currency={currency}
              monthlyBudget={monthlyBudget}
              seedingSample={seedingSample}
              onQuickAdd={(input) => handleAddOrUpdateExpense(input)}
              onEditExpense={handleOpenEdit}
              onDeleteExpense={handleDeleteExpense}
              onOpenNewModal={handleOpenNew}
              onNavigateTransactions={(cat) => {
                setTransactionCategoryJump(cat || 'All');
                setActiveTab('transactions');
              }}
              onLoadSampleMonth={handleLoadSampleMonth}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              key={transactionCategoryJump}
              expenses={monthExpenses}
              loading={dataLoading}
              currency={currency}
              initialCategoryFilter={transactionCategoryJump}
              onEdit={handleOpenEdit}
              onDelete={handleDeleteExpense}
              onOpenNewModal={handleOpenNew}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              monthKey={selectedMonth}
              monthExpenses={monthExpenses}
              currency={currency}
              monthlyBudget={monthlyBudget}
              categoryBudgets={activeCategoryBudgets}
              onSaveOverallBudget={handleSaveOverallBudget}
              onSaveCategoryBudget={handleSaveCategoryBudget}
              onDeleteCategoryBudget={handleDeleteCategoryBudget}
            />
          )}
        </main>
      </div>

      <ExpenseFormModal
        isOpen={modalOpen}
        currency={currency}
        initialExpense={editingExpense}
        onClose={() => setModalOpen(false)}
        onSubmit={handleAddOrUpdateExpense}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
