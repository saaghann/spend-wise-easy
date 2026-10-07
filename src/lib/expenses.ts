import { supabase } from "@/integrations/supabase/client";
import { createStore, useDataLoaded } from "./store";
import { reportDbError } from "./db-error";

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

type ExpensesState = { expenses: Expense[] };

export const expensesStore = createStore<ExpensesState>({ expenses: [] });

export const useExpenses = () => expensesStore.use().expenses;
export const useExpensesLoaded = () => useDataLoaded();

const sortByDate = (list: Expense[]) =>
  [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

export function rowToExpense(r: Record<string, unknown>): Expense {
  return {
    id: String(r["id"]),
    title: String(r["title"]),
    amount: Number(r["amount"]),
    category: String(r["category"]),
    date: String(r["date"]),
    payment_method: String(r["payment_method"]),
    notes: (r["notes"] as string) ?? "",
    created_at: String(r["created_at"]),
    updated_at: String(r["updated_at"]),
  };
}

/** Optimistic add; rolls back and shows a friendly error if saving fails. */
export async function addExpense(input: Omit<Expense, "id" | "created_at" | "updated_at">) {
  const now = new Date().toISOString();
  const expense: Expense = { ...input, notes: input.notes ?? "", id: crypto.randomUUID(), created_at: now, updated_at: now };
  const prev = expensesStore.get().expenses;
  expensesStore.set({ expenses: sortByDate([expense, ...prev]) });
  const { error } = await supabase.from("expenses").insert({
    id: expense.id, title: expense.title, amount: expense.amount, category: expense.category,
    date: expense.date, payment_method: expense.payment_method, notes: expense.notes ?? "",
  });
  if (error) {
    expensesStore.set({ expenses: prev });
    reportDbError("save the expense", error);
    return false;
  }
  return true;
}

export async function updateExpense(id: string, input: Partial<Expense>) {
  const prev = expensesStore.get().expenses;
  expensesStore.set({
    expenses: sortByDate(prev.map((e) => (e.id === id ? { ...e, ...input, updated_at: new Date().toISOString() } : e))),
  });
  const { title, amount, category, date, payment_method, notes } = { ...prev.find((e) => e.id === id)!, ...input };
  const { error } = await supabase
    .from("expenses")
    .update({ title, amount, category, date, payment_method, notes: notes ?? "" })
    .eq("id", id);
  if (error) {
    expensesStore.set({ expenses: prev });
    reportDbError("update the expense", error);
    return false;
  }
  return true;
}

export async function deleteExpense(id: string) {
  const prev = expensesStore.get().expenses;
  expensesStore.set({ expenses: prev.filter((e) => e.id !== id) });
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) {
    expensesStore.set({ expenses: prev });
    reportDbError("delete the expense", error);
    return false;
  }
  return true;
}

export async function clearExpenses() {
  const prev = expensesStore.get().expenses;
  expensesStore.set({ expenses: [] });
  const { data } = await supabase.auth.getUser();
  const { error } = await supabase.from("expenses").delete().eq("user_id", data.user?.id ?? "");
  if (error) {
    expensesStore.set({ expenses: prev });
    reportDbError("delete your expenses", error);
    return false;
  }
  return true;
}

export function getExpense(id: string) {
  return expensesStore.get().expenses.find((e) => e.id === id);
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
