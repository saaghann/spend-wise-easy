import { supabase } from "@/integrations/supabase/client";
import { loadedStore } from "./store";
import { expensesStore, rowToExpense } from "./expenses";
import { incomeStore, rowToIncome } from "./income";
import { budgetStore } from "./budget";
import { applyProfile, resetSettings } from "./settings";

let loadingFor: string | null = null;
let loadedFor: string | null = null;
let inflight: Promise<void> | null = null;

/** Fetch the signed-in user's data once (RLS guarantees only their rows come back). */
export function loadUserData(userId: string): Promise<void> {
  if (loadedFor === userId) return Promise.resolve();
  if (loadingFor === userId && inflight) return inflight;
  loadingFor = userId;
  inflight = (async () => {
    const [exp, inc, bud, prof] = await Promise.all([
      supabase.from("expenses").select("*").order("date", { ascending: false }),
      supabase.from("income").select("*").order("date", { ascending: false }),
      supabase.from("budgets").select("month, amount"),
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    ]);
    const err = exp.error || inc.error || bud.error || prof.error;
    if (err) throw new Error("load_failed");
    expensesStore.set({ expenses: (exp.data ?? []).map(rowToExpense) });
    incomeStore.set({ income: (inc.data ?? []).map(rowToIncome) });
    budgetStore.set({
      budgets: Object.fromEntries((bud.data ?? []).map((b) => [b.month, Number(b.amount)])),
    });
    applyProfile(prof.data);
    loadedFor = userId;
    loadedStore.set(true);
  })().finally(() => {
    loadingFor = null;
    inflight = null;
  });
  return inflight;
}

/** Wipe all in-memory financial data (used on sign-out / user switch). */
export function resetUserData() {
  loadedFor = null;
  loadingFor = null;
  inflight = null;
  expensesStore.reset();
  incomeStore.reset();
  budgetStore.reset();
  resetSettings();
  loadedStore.set(false);
}
