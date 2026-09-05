import { createPersistentStore } from "./store";

export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: string;
  /** ISO date, always YYYY-MM-DD */
  date: string;
  payment_method: string;
  notes?: string;
  created_at: string;
  updated_at: string;
};

export const CATEGORIES = [
  "Food",
  "Transportation",
  "Shopping",
  "Entertainment",
  "Bills",
  "Healthcare",
  "Education",
  "Travel",
  "Other",
] as const;

export const PAYMENT_METHODS = [
  "Cash",
  "Debit Card",
  "Credit Card",
  "UPI",
  "Bank Transfer",
  "Other",
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "var(--chart-1)",
  Transportation: "var(--chart-2)",
  Shopping: "var(--chart-3)",
  Entertainment: "var(--chart-4)",
  Bills: "var(--chart-5)",
  Healthcare: "var(--chart-6)",
  Education: "var(--chart-7)",
  Travel: "var(--chart-8)",
  Other: "var(--chart-9)",
};

const toISODate = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
};

/** Demo data — delete these rows any time from Settings → Clear all data. */
export const SAMPLE_EXPENSES: Expense[] = [
  ["Lunch at cafe", 250, "Food", 0, "UPI"],
  ["Metro card recharge", 120, "Transportation", 0, "UPI"],
  ["Sneakers", 1500, "Shopping", 2, "Credit Card"],
  ["Electricity bill", 2000, "Bills", 4, "Bank Transfer"],
  ["Movie night", 500, "Entertainment", 6, "Debit Card"],
  ["Groceries", 1850, "Food", 9, "Cash"],
  ["Pharmacy", 640, "Healthcare", 14, "UPI"],
  ["Online course", 1999, "Education", 22, "Credit Card"],
  ["Weekend trip", 4300, "Travel", 38, "Credit Card"],
  ["Internet bill", 899, "Bills", 45, "UPI"],
  ["Dinner with friends", 1240, "Food", 62, "Cash"],
  ["Cab rides", 760, "Transportation", 75, "UPI"],
].map(([title, amount, category, ago, pm], i) => ({
  id: `sample-${i + 1}`,
  title: title as string,
  amount: amount as number,
  category: category as string,
  date: daysAgo(ago as number),
  payment_method: pm as string,
  notes: "",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}));

type ExpensesState = { expenses: Expense[] };

const store = createPersistentStore<ExpensesState>("spendwise.expenses", {
  expenses: SAMPLE_EXPENSES,
});

export const useExpenses = () => store.use().expenses;
export const useExpensesLoaded = () => {
  store.use();
  return store.isLoaded();
};

const commit = (expenses: Expense[]) => store.set({ expenses });

export function addExpense(input: Omit<Expense, "id" | "created_at" | "updated_at">) {
  const now = new Date().toISOString();
  const expense: Expense = {
    ...input,
    id: crypto.randomUUID(),
    created_at: now,
    updated_at: now,
  };
  commit([expense, ...store.get().expenses]);
  return expense;
}

export function updateExpense(id: string, input: Partial<Expense>) {
  commit(
    store
      .get()
      .expenses.map((e) =>
        e.id === id ? { ...e, ...input, updated_at: new Date().toISOString() } : e,
      ),
  );
}

export function deleteExpense(id: string) {
  commit(store.get().expenses.filter((e) => e.id !== id));
}

export function clearExpenses() {
  commit([]);
}

export function getExpense(id: string) {
  return store.get().expenses.find((e) => e.id === id);
}

/* ---------- derived calculations ---------- */

export function summarize(expenses: Expense[]) {
  const today = toISODate(new Date());
  const month = today.slice(0, 7);

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const thisMonth = expenses
    .filter((e) => e.date.startsWith(month))
    .reduce((s, e) => s + e.amount, 0);
  const todayTotal = expenses.filter((e) => e.date === today).reduce((s, e) => s + e.amount, 0);

  return { total, thisMonth, today: todayTotal, count: expenses.length };
}

export function byCategory(expenses: Expense[]) {
  const map = new Map<string, number>();
  expenses.forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.amount));
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function byMonth(expenses: Expense[], months = 6) {
  const result: { month: string; label: string; amount: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    result.push({
      month: key,
      label: d.toLocaleString("en-IN", { month: "short" }),
      amount: expenses.filter((e) => e.date.startsWith(key)).reduce((s, e) => s + e.amount, 0),
    });
  }
  return result;
}
