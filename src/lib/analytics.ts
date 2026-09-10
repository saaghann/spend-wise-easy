import type { Expense } from "./expenses";
import { byCategory } from "./expenses";
import { shiftMonth, monthKey } from "./budget";

export type Period = string; // "YYYY-MM" or "all"

export const isAll = (period: Period) => period === "all";

export function inPeriod(expenses: Expense[], period: Period) {
  return isAll(period) ? expenses : expenses.filter((e) => e.date.startsWith(period));
}

export function overview(entries: Expense[]) {
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const months = new Set(entries.map((e) => e.date.slice(0, 7)));
  const days = new Set(entries.map((e) => e.date));
  const sorted = [...entries].sort((a, b) => b.amount - a.amount);
  const categories = byCategory(entries);
  return {
    total,
    count: entries.length,
    monthlyAverage: months.size ? total / months.size : 0,
    dailyAverage: days.size ? total / days.size : 0,
    largest: sorted[0],
    topCategory: categories[0],
    average: entries.length ? total / entries.length : 0,
    categories,
    top5: sorted.slice(0, 5),
    monthsCovered: months.size,
  };
}

/** Percentage share per category, sorted high → low. */
export function categoryShares(entries: Expense[]) {
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const counts = new Map<string, number>();
  entries.forEach((e) => counts.set(e.category, (counts.get(e.category) ?? 0) + 1));
  return byCategory(entries).map((c) => ({
    ...c,
    percent: total > 0 ? (c.amount / total) * 100 : 0,
    count: counts.get(c.category) ?? 0,
  }));
}

export function monthOverMonth(expenses: Expense[], month: string) {
  const prev = shiftMonth(month, -1);
  const sum = (key: string) =>
    expenses.filter((e) => e.date.startsWith(key)).reduce((s, e) => s + e.amount, 0);
  const current = sum(month);
  const previous = sum(prev);
  const hasPrevious = expenses.some((e) => e.date.startsWith(prev));
  const diff = current - previous;
  const percent = previous > 0 ? (diff / previous) * 100 : null;
  return { current, previous, prevMonth: prev, hasPrevious, diff, percent };
}

/** Most frequent value of a field, with its count. */
function mostCommon(values: string[]) {
  const counts = new Map<string, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  const entry = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return entry ? { value: entry[0], count: entry[1] } : undefined;
}

export function patterns(entries: Expense[]) {
  const byDay = new Map<string, number>();
  entries.forEach((e) => byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.amount));
  const highestDay = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const total = entries.reduce((s, e) => s + e.amount, 0);
  return {
    highestDay: highestDay ? { date: highestDay[0], amount: highestDay[1] } : undefined,
    commonCategory: mostCommon(entries.map((e) => e.category)),
    commonPayment: mostCommon(entries.map((e) => e.payment_method)),
    count: entries.length,
    average: entries.length ? total / entries.length : 0,
  };
}

/* ---------- trend series ---------- */

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export type TrendMode = "daily" | "weekly" | "monthly";

export function trendSeries(entries: Expense[], mode: TrendMode, endMonth: string) {
  const end = isAll(endMonth) ? new Date() : new Date(`${endMonth}-01T00:00:00`);
  const sum = (predicate: (e: Expense) => boolean) =>
    entries.filter(predicate).reduce((s, e) => s + e.amount, 0);

  if (mode === "monthly") {
    const base = isAll(endMonth) ? monthKey(new Date()) : endMonth;
    const out: { label: string; amount: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const key = shiftMonth(base, -i);
      const [, m] = key.split("-").map(Number);
      out.push({
        label: new Date(2000, (m ?? 1) - 1, 1).toLocaleString("en-IN", { month: "short" }),
        amount: sum((e) => e.date.startsWith(key)),
      });
    }
    return out;
  }

  // last day of selected month, or today when viewing all data
  const last = isAll(endMonth)
    ? new Date()
    : new Date(end.getFullYear(), end.getMonth() + 1, 0);

  if (mode === "daily") {
    const out: { label: string; amount: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(last);
      d.setDate(d.getDate() - i);
      const key = iso(d);
      out.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, amount: sum((e) => e.date === key) });
    }
    return out;
  }

  const out: { label: string; amount: number }[] = [];
  for (let i = 7; i >= 0; i--) {
    const endD = new Date(last);
    endD.setDate(endD.getDate() - i * 7);
    const startD = new Date(endD);
    startD.setDate(startD.getDate() - 6);
    const a = iso(startD);
    const b = iso(endD);
    out.push({
      label: `${startD.getDate()}/${startD.getMonth() + 1}`,
      amount: sum((e) => e.date >= a && e.date <= b),
    });
  }
  return out;
}
