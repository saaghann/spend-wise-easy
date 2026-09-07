import { createPersistentStore } from "./store";

export type Income = {
  id: string;
  title: string;
  amount: number;
  category: string;
  /** ISO date, always YYYY-MM-DD */
  date: string;
  notes?: string;
  created_at: string;
  updated_at: string;
};

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Business",
  "Investment",
  "Gift",
  "Other",
] as const;

const toISODate = (d: Date) => d.toISOString().slice(0, 10);
const monthsAgo = (n: number, day = 5) => {
  const now = new Date();
  return toISODate(new Date(now.getFullYear(), now.getMonth() - n, day));
};

/** Demo data — delete these rows any time from Settings → Clear all data. */
export const SAMPLE_INCOME: Income[] = [
  ["Monthly salary", 45000, "Salary", 0],
  ["Website project", 12000, "Freelance", 0],
  ["Monthly salary", 45000, "Salary", 1],
  ["Dividend payout", 3200, "Investment", 1],
  ["Monthly salary", 45000, "Salary", 2],
  ["Birthday gift", 2500, "Gift", 2],
].map(([title, amount, category, ago], i) => ({
  id: `sample-income-${i + 1}`,
  title: title as string,
  amount: amount as number,
  category: category as string,
  date: monthsAgo(ago as number),
  notes: "",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}));

type IncomeState = { income: Income[] };

const store = createPersistentStore<IncomeState>("spendwise.income", {
  income: SAMPLE_INCOME,
});

export const useIncome = () => store.use().income;
export const useIncomeLoaded = () => {
  store.use();
  return store.isLoaded();
};

const commit = (income: Income[]) => store.set({ income });

export function addIncome(input: Omit<Income, "id" | "created_at" | "updated_at">) {
  const now = new Date().toISOString();
  const entry: Income = { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now };
  commit([entry, ...store.get().income]);
  return entry;
}

export function updateIncome(id: string, input: Partial<Income>) {
  commit(
    store
      .get()
      .income.map((e) =>
        e.id === id ? { ...e, ...input, updated_at: new Date().toISOString() } : e,
      ),
  );
}

export function deleteIncome(id: string) {
  commit(store.get().income.filter((e) => e.id !== id));
}

export function clearIncome() {
  commit([]);
}

export function totalOf(entries: { amount: number }[]) {
  return entries.reduce((s, e) => s + e.amount, 0);
}

export function inMonth<T extends { date: string }>(entries: T[], month: string) {
  return entries.filter((e) => e.date.startsWith(month));
}
