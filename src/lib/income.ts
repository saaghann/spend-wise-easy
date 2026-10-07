import { supabase } from "@/integrations/supabase/client";
import { createStore, useDataLoaded } from "./store";
import { reportDbError } from "./db-error";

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

type IncomeState = { income: Income[] };

export const incomeStore = createStore<IncomeState>({ income: [] });

export const useIncome = () => incomeStore.use().income;
export const useIncomeLoaded = () => useDataLoaded();

const sortByDate = (list: Income[]) =>
  [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

export function rowToIncome(r: Record<string, unknown>): Income {
  return {
    id: String(r["id"]),
    title: String(r["title"]),
    amount: Number(r["amount"]),
    category: String(r["category"]),
    date: String(r["date"]),
    notes: (r["notes"] as string) ?? "",
    created_at: String(r["created_at"]),
    updated_at: String(r["updated_at"]),
  };
}

export async function addIncome(input: Omit<Income, "id" | "created_at" | "updated_at">) {
  const now = new Date().toISOString();
  const entry: Income = { ...input, notes: input.notes ?? "", id: crypto.randomUUID(), created_at: now, updated_at: now };
  const prev = incomeStore.get().income;
  incomeStore.set({ income: sortByDate([entry, ...prev]) });
  const { error } = await supabase.from("income").insert({
    id: entry.id, title: entry.title, amount: entry.amount, category: entry.category,
    date: entry.date, notes: entry.notes ?? "",
  });
  if (error) {
    incomeStore.set({ income: prev });
    reportDbError("save the income", error);
    return false;
  }
  return true;
}

export async function updateIncome(id: string, input: Partial<Income>) {
  const prev = incomeStore.get().income;
  incomeStore.set({
    income: sortByDate(prev.map((e) => (e.id === id ? { ...e, ...input, updated_at: new Date().toISOString() } : e))),
  });
  const { title, amount, category, date, notes } = { ...prev.find((e) => e.id === id)!, ...input };
  const { error } = await supabase.from("income").update({ title, amount, category, date, notes: notes ?? "" }).eq("id", id);
  if (error) {
    incomeStore.set({ income: prev });
    reportDbError("update the income", error);
    return false;
  }
  return true;
}

export async function deleteIncome(id: string) {
  const prev = incomeStore.get().income;
  incomeStore.set({ income: prev.filter((e) => e.id !== id) });
  const { error } = await supabase.from("income").delete().eq("id", id);
  if (error) {
    incomeStore.set({ income: prev });
    reportDbError("delete the income", error);
    return false;
  }
  return true;
}

export async function clearIncome() {
  const prev = incomeStore.get().income;
  incomeStore.set({ income: [] });
  const { data } = await supabase.auth.getUser();
  const { error } = await supabase.from("income").delete().eq("user_id", data.user?.id ?? "");
  if (error) {
    incomeStore.set({ income: prev });
    reportDbError("delete your income", error);
    return false;
  }
  return true;
}

export function totalOf(entries: { amount: number }[]) {
  return entries.reduce((s, e) => s + e.amount, 0);
}

export function inMonth<T extends { date: string }>(entries: T[], month: string) {
  return entries.filter((e) => e.date.startsWith(month));
}
