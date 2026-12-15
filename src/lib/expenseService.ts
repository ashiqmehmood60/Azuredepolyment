import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CURRENCIES,
  CurrencyCode,
  DATE_PATTERN,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseInput,
  MAX_AMOUNT,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  PAYMENT_METHODS,
  UserSettings,
  categoryToId,
  getCurrentMonthKey,
} from '../types/expense';

export function sanitizeExpenseInput(input: ExpenseInput): ExpenseInput {
  const title = input.title.trim().slice(0, MAX_TITLE_LENGTH);
  if (!title) {
    throw new Error('Expense description is required.');
  }

  const amount = Number(Number(input.amount).toFixed(2));
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    throw new Error(`Amount must be between 0.01 and ${MAX_AMOUNT.toLocaleString()}.`);
  }

  if (!EXPENSE_CATEGORIES.includes(input.category)) {
    throw new Error('Select a valid expense category.');
  }

  const date = input.date.trim();
  if (!DATE_PATTERN.test(date)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }

  if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
    throw new Error('Select a valid payment method.');
  }

  const notes = (input.notes || '').trim().slice(0, MAX_NOTES_LENGTH);

  return {
    title,
    amount,
    category: input.category,
    date,
    paymentMethod: input.paymentMethod,
    notes,
  };
}

export async function ensureUserSettings(user: User): Promise<UserSettings> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserSettings;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Account Owner')
      .trim()
      .slice(0, MAX_DISPLAY_NAME_LENGTH);
    const email = (user.email || 'user@example.com').trim().slice(0, MAX_EMAIL_LENGTH);

    const payload: UserSettings = {
      ownerId: user.uid,
      displayName: displayName || 'Account Owner',
      email: email.length >= 3 ? email : 'user@example.com',
      currency: 'USD',
      monthlyBudget: 3000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserBudgetSettings(
  uid: string,
  currency: CurrencyCode,
  monthlyBudget: number,
): Promise<void> {
  if (!CURRENCIES.includes(currency)) {
    throw new Error('Unsupported currency selected.');
  }
  const cleanBudget = Number(Number(monthlyBudget).toFixed(2));
  if (!Number.isFinite(cleanBudget) || cleanBudget <= 0 || cleanBudget > MAX_AMOUNT) {
    throw new Error(`Monthly budget must be between 1 and ${MAX_AMOUNT.toLocaleString()}.`);
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      currency,
      monthlyBudget: cleanBudget,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createExpense(uid: string, input: ExpenseInput): Promise<string> {
  const clean = sanitizeExpenseInput(input);
  const expensesCol = collection(db, 'users', uid, 'expenses');
  const newDocRef = doc(expensesCol);
  const path = `users/${uid}/expenses/${newDocRef.id}`;

  try {
    await setDoc(newDocRef, {
      ownerId: uid,
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      date: clean.date,
      paymentMethod: clean.paymentMethod,
      notes: clean.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newDocRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(
  uid: string,
  expenseId: string,
  input: ExpenseInput,
): Promise<void> {
  const clean = sanitizeExpenseInput(input);
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'expenses', expenseId), {
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      date: clean.date,
      paymentMethod: clean.paymentMethod,
      notes: clean.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpense(uid: string, expenseId: string): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCategoryBudget(
  uid: string,
  category: ExpenseCategory,
  limitAmount: number,
  existsAlready: boolean,
): Promise<void> {
  if (!EXPENSE_CATEGORIES.includes(category)) {
    throw new Error('Invalid category.');
  }
  const cleanLimit = Number(Number(limitAmount).toFixed(2));
  if (!Number.isFinite(cleanLimit) || cleanLimit <= 0 || cleanLimit > MAX_AMOUNT) {
    throw new Error(`Budget limit must be between 1 and ${MAX_AMOUNT.toLocaleString()}.`);
  }

  const categoryId = categoryToId(category);
  const path = `users/${uid}/categoryBudgets/${categoryId}`;
  const ref = doc(db, 'users', uid, 'categoryBudgets', categoryId);

  try {
    if (existsAlready) {
      await updateDoc(ref, {
        limitAmount: cleanLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        category,
        limitAmount: cleanLimit,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCategoryBudget(uid: string, category: ExpenseCategory): Promise<void> {
  const categoryId = categoryToId(category);
  const path = `users/${uid}/categoryBudgets/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'categoryBudgets', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function buildSampleExpenses(monthKey = getCurrentMonthKey()): ExpenseInput[] {
  return [
    {
      title: 'Monthly Apartment Rent',
      amount: 1450.0,
      category: 'Housing',
      date: `${monthKey}-01`,
      paymentMethod: 'Bank Transfer',
      notes: 'Base monthly lease payment',
    },
    {
      title: 'Whole Foods Market',
      amount: 128.45,
      category: 'Food & Dining',
      date: `${monthKey}-03`,
      paymentMethod: 'Card',
      notes: 'Weekly groceries and produce',
    },
    {
      title: 'City Electric & Gas',
      amount: 94.2,
      category: 'Utilities',
      date: `${monthKey}-05`,
      paymentMethod: 'Bank Transfer',
      notes: 'Monthly utility statement',
    },
    {
      title: 'Metro Transit Pass',
      amount: 62.0,
      category: 'Transport',
      date: `${monthKey}-06`,
      paymentMethod: 'Digital Wallet',
      notes: '30-day commuter pass',
    },
    {
      title: 'Corner Bistro Dinner',
      amount: 54.8,
      category: 'Food & Dining',
      date: `${monthKey}-09`,
      paymentMethod: 'Card',
      notes: 'Dinner with friends',
    },
    {
      title: 'Cloud Storage & Streaming',
      amount: 28.99,
      category: 'Subscriptions',
      date: `${monthKey}-11`,
      paymentMethod: 'Card',
      notes: 'Recurring digital plans',
    },
    {
      title: 'Pharmacy & Vitamins',
      amount: 41.5,
      category: 'Healthcare',
      date: `${monthKey}-13`,
      paymentMethod: 'Digital Wallet',
      notes: 'Prescription refill',
    },
    {
      title: 'Running Shoes',
      amount: 118.0,
      category: 'Shopping',
      date: `${monthKey}-14`,
      paymentMethod: 'Card',
      notes: 'Replacement training pair',
    },
  ];
}

export async function seedSampleMonthToFirestore(
  uid: string,
  monthKey = getCurrentMonthKey(),
): Promise<void> {
  const path = `users/${uid}/expenses`;
  try {
    const batch = writeBatch(db);
    const samples = buildSampleExpenses(monthKey);
    for (const item of samples) {
      const ref = doc(collection(db, 'users', uid, 'expenses'));
      batch.set(ref, {
        ownerId: uid,
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const defaultCaps: Array<{ category: ExpenseCategory; limitAmount: number }> = [
      { category: 'Housing', limitAmount: 1500 },
      { category: 'Food & Dining', limitAmount: 450 },
      { category: 'Transport', limitAmount: 180 },
      { category: 'Utilities', limitAmount: 160 },
    ];
    for (const cap of defaultCaps) {
      const ref = doc(db, 'users', uid, 'categoryBudgets', categoryToId(cap.category));
      batch.set(ref, {
        ownerId: uid,
        category: cap.category,
        limitAmount: cap.limitAmount,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
