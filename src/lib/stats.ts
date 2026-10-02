/**
 * Explainable statistics for SpendWise — mean, median, % change,
 * category aggregation, rolling averages, simple anomaly detection,
 * and a transparent run-rate forecast. Everything is derived from stored data.
 */
import type { Expense } from "./expenses";
import type { Income } from "./income";
import { shiftMonth, monthLabel, budgetStatus } from "./budget";

export const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
export const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
export function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
export function stdDev(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
}
export const pctChange = (current: number, previous: number) =>
  previous > 0 ? ((current - previous) / previous) * 100 : null;

const round = (n: number) => Math.round(n * 100) / 100;

function categoryTotals(entries: Expense[]) {
  const total = sum(entries.map((e) => e.amount));
  const map = new Map<string, { amount: number; count: number }>();
  entries.forEach((e) => {
    const c = map.get(e.category) ?? { amount: 0, count: 0 };
    c.amount += e.amount;
    c.count += 1;
    map.set(e.category, c);
  });
  return [...map.entries()]
    .map(([category, v]) => ({
      category,
      amount: v.amount,
      count: v.count,
      percent: total ? round((v.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export type Anomaly = {
  id: string;
  title: string;
  category: string;
  date: string;
  amount: number;
  categoryAverage: number;
  ratio: number;
};

/**
 * Flags an expense when it is ≥ 2× the mean of OTHER expenses in the same
 * category AND more than 2 standard deviations above that mean.
 * Requires at least 3 prior entries in the category.
 */
export function detectAnomalies(all: Expense[], scope: Expense[]): Anomaly[] | null {
  const byCat = new Map<string, Expense[]>();
  all.forEach((e) => byCat.set(e.category, [...(byCat.get(e.category) ?? []), e]));
  let evaluable = false;
  const out: Anomaly[] = [];
  for (const e of scope) {
    const others = (byCat.get(e.category) ?? []).filter((o) => o.id !== e.id).map((o) => o.amount);
    if (others.length < 3) continue;
    evaluable = true;
    const m = mean(others);
    const sd = stdDev(others);
    if (m > 0 && e.amount >= 2 * m && e.amount > m + 2 * sd) {
      out.push({
        id: e.id,
        title: e.title,
        category: e.category,
        date: e.date,
        amount: e.amount,
        categoryAverage: round(m),
        ratio: round(e.amount / m),
      });
    }
  }
  return evaluable ? out.sort((a, b) => b.ratio - a.ratio) : null;
}

/** Run-rate projection; only for the current month once ≥ 5 days have passed. */
export function forecast(expenses: Expense[], month: string, today = new Date()) {
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  if (month !== key) return null;
  const elapsed = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const spent = sum(expenses.filter((e) => e.date.startsWith(month)).map((e) => e.amount));
  if (elapsed < 5 || spent <= 0) return { ready: false as const, elapsed, daysInMonth, spent };
  return {
    ready: true as const,
    elapsed,
    daysInMonth,
    spent,
    estimate: Math.round((spent / elapsed) * daysInMonth),
  };
}

/** Structured, minimal context sent to the AI. No ids, notes, or personal info. */
export function buildFinanceContext(opts: {
  expenses: Expense[];
  income: Income[];
  month: string;
  budget: number;
  currency: string;
}) {
  const { expenses, income, month, budget, currency } = opts;
  const prev = shiftMonth(month, -1);
  const inM = <T extends { date: string }>(xs: T[], m: string) => xs.filter((x) => x.date.startsWith(m));
  const mExp = inM(expenses, month);
  const pExp = inM(expenses, prev);
  const mInc = inM(income, month);
  const pInc = inM(income, prev);
  const amounts = mExp.map((e) => e.amount);
  const monthlyExpenses = sum(amounts);
  const prevExpenses = sum(pExp.map((e) => e.amount));
  const status = budgetStatus(budget, monthlyExpenses);

  const trend = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((k) => ({
    month: monthLabel(k),
    expenses: sum(inM(expenses, k).map((e) => e.amount)),
    income: sum(inM(income, k).map((e) => e.amount)),
  }));
  const rolling3 = trend.map((t, i) =>
    i >= 2 ? Math.round(mean(trend.slice(i - 2, i + 1).map((x) => x.expenses))) : null,
  );

  const payment = new Map<string, { amount: number; count: number }>();
  mExp.forEach((e) => {
    const p = payment.get(e.payment_method) ?? { amount: 0, count: 0 };
    p.amount += e.amount;
    p.count += 1;
    payment.set(e.payment_method, p);
  });

  const prevCats = categoryTotals(pExp);
  const curCats = categoryTotals(mExp);

  return {
    currency,
    selected_month: monthLabel(month),
    previous_month: monthLabel(prev),
    lifetime: {
      total_expenses: sum(expenses.map((e) => e.amount)),
      total_income: sum(income.map((e) => e.amount)),
      net_balance: sum(income.map((e) => e.amount)) - sum(expenses.map((e) => e.amount)),
      expense_count: expenses.length,
    },
    month: {
      income: sum(mInc.map((e) => e.amount)),
      expenses: monthlyExpenses,
      net_balance: sum(mInc.map((e) => e.amount)) - monthlyExpenses,
      transaction_count: mExp.length,
      mean_expense: round(mean(amounts)),
      median_expense: round(median(amounts)),
      category_totals: curCats,
      payment_methods: [...payment.entries()]
        .map(([method, v]) => ({ method, ...v }))
        .sort((a, b) => b.count - a.count),
      largest_expenses: [...mExp]
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map((e) => ({ title: e.title, amount: e.amount, category: e.category, date: e.date })),
    },
    previous: {
      income: sum(pInc.map((e) => e.amount)),
      expenses: prevExpenses,
      transaction_count: pExp.length,
      mean_expense: round(mean(pExp.map((e) => e.amount))),
      category_totals: prevCats,
    },
    month_over_month: {
      has_previous_data: pExp.length > 0,
      expense_change: monthlyExpenses - prevExpenses,
      expense_change_percent: pctChange(monthlyExpenses, prevExpenses),
    },
    budget: {
      amount: budget,
      spent: monthlyExpenses,
      remaining: status.remaining,
      percent_used: status.percent,
      status: budget <= 0 ? "no budget set" : status.level === "over" ? "over budget" : status.level === "warning" ? "near budget limit" : "under budget",
    },
    monthly_trend: trend.map((t, i) => ({ ...t, rolling_3_month_avg_expenses: rolling3[i] })),
    unusual_expenses: detectAnomalies(expenses, mExp),
    forecast: forecast(expenses, month),
  };
}

export type FinanceContext = ReturnType<typeof buildFinanceContext>;
