import { supabase } from "@/integrations/supabase/client";
import { createStore } from "./store";
import { reportDbError } from "./db-error";

type BudgetState = {
  /** month key "YYYY-MM" → budget amount */
  budgets: Record<string, number>;
};

export const budgetStore = createStore<BudgetState>({ budgets: {} });

export const useBudgets = () => budgetStore.use().budgets;

export async function setBudget(month: string, amount: number) {
  const prev = budgetStore.get().budgets;
  budgetStore.set({ budgets: { ...prev, [month]: amount } });
  const { data } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("budgets")
    .upsert({ user_id: data.user?.id ?? "", month, amount }, { onConflict: "user_id,month" });
  if (error) {
    budgetStore.set({ budgets: prev });
    reportDbError("save the budget", error);
    return false;
  }
  return true;
}

export function getBudget(month: string, fallback: number) {
  const value = budgetStore.get().budgets[month];
  return typeof value === "number" ? value : fallback;
}

export function budgetStatus(budget: number, spent: number) {
  const percent = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  const remaining = budget - spent;
  const level: "ok" | "warning" | "over" =
    budget <= 0 ? "ok" : percent >= 100 ? "over" : percent >= 80 ? "warning" : "ok";
  const message =
    budget <= 0
      ? "No budget set for this month."
      : level === "over"
        ? "You've exceeded your monthly budget."
        : level === "warning"
          ? "You're approaching your monthly budget."
          : "You're within your budget.";
  return { percent, remaining, level, message };
}

/* ---------- month helpers ---------- */

export const monthKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export const currentMonth = () => monthKey(new Date());

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
}

export function shortMonthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, 1).toLocaleString("en-IN", { month: "short" });
}

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  return monthKey(new Date(y ?? 1970, (m ?? 1) - 1 + delta, 1));
}

export function lastMonths(count: number, end = currentMonth()) {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) keys.push(shiftMonth(end, -i));
  return keys;
}
