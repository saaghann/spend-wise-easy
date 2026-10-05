import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, TrendingUp, Upload, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { expensesStore, rowToExpense } from "@/lib/expenses";
import { incomeStore, rowToIncome } from "@/lib/income";
import { budgetStore } from "@/lib/budget";

/** Shown to new users with no financial data. Never inserts fake data. */
export function WelcomeCard() {
  return (
    <div className="card-surface flex flex-col items-center gap-3 px-4 py-10 text-center sm:py-14">
      <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <Wallet className="size-6" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-bold sm:text-xl">Welcome to SpendWise</h2>
      <p className="max-w-sm text-sm text-muted-foreground">Start by adding your first income or expense.</p>
      <div className="mt-2 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Button asChild className="min-h-11">
          <Link to="/add"><Plus className="size-4" aria-hidden="true" /> Add Expense</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/income" search={{ new: true }}><TrendingUp className="size-4" aria-hidden="true" /> Add Income</Link>
        </Button>
      </div>
    </div>
  );
}

type LocalRow = { id?: string; title?: string; amount?: number; category?: string; date?: string; notes?: string; payment_method?: string };

function readLocal(key: string, field: string): LocalRow[] {
  try {
    const raw = window.localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw)[field] as LocalRow[]) : [];
    // Skip old built-in demo rows — only the user's own entries are imported.
    return Array.isArray(list) ? list.filter((r) => r && !String(r.id ?? "").startsWith("sample-")) : [];
  } catch {
    return [];
  }
}

const validRow = (r: LocalRow) =>
  typeof r.title === "string" && r.title.trim() && Number(r.amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.date ?? "") && r.category;

/** One-time offer to copy data saved in this browser (pre-accounts) into the signed-in account. */
export function ImportLocalBanner({ userId }: { userId: string }) {
  const flag = `spendwise.imported.${userId}`;
  const [counts, setCounts] = useState<{ e: LocalRow[]; i: LocalRow[]; b: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem(flag)) return;
    const e = readLocal("spendwise.expenses", "expenses").filter(validRow);
    const i = readLocal("spendwise.income", "income").filter(validRow);
    let b: Record<string, number> = {};
    try {
      b = JSON.parse(window.localStorage.getItem("spendwise.budgets") ?? "{}").budgets ?? {};
    } catch {
      b = {};
    }
    if (e.length || i.length) setCounts({ e, i, b });
  }, [flag]);

  if (!counts) return null;

  const dismiss = () => {
    window.localStorage.setItem(flag, "dismissed");
    setCounts(null);
  };

  const runImport = async () => {
    setBusy(true);
    const [er, ir] = await Promise.all([
      counts.e.length
        ? supabase.from("expenses").insert(counts.e.map((r) => ({
            title: r.title!.slice(0, 120), amount: Number(r.amount), category: r.category!, date: r.date!,
            payment_method: r.payment_method || "Other", notes: (r.notes ?? "").slice(0, 500),
          }))).select()
        : Promise.resolve({ data: [], error: null }),
      counts.i.length
        ? supabase.from("income").insert(counts.i.map((r) => ({
            title: r.title!.slice(0, 120), amount: Number(r.amount), category: r.category!, date: r.date!,
            notes: (r.notes ?? "").slice(0, 500),
          }))).select()
        : Promise.resolve({ data: [], error: null }),
    ]);
    const budgetRows = Object.entries(counts.b)
      .filter(([m, a]) => /^\d{4}-\d{2}$/.test(m) && Number(a) >= 0 && budgetStore.get().budgets[m] === undefined)
      .map(([month, amount]) => ({ user_id: userId, month, amount: Number(amount) }));
    if (budgetRows.length) {
      const { error } = await supabase.from("budgets").upsert(budgetRows, { onConflict: "user_id,month" });
      if (!error) budgetStore.set({ budgets: { ...budgetStore.get().budgets, ...Object.fromEntries(budgetRows.map((r) => [r.month, r.amount])) } });
    }
    setBusy(false);
    if (er.error || ir.error) {
      toast.error("Couldn't import everything. Please try again.");
      return;
    }
    const sort = <T extends { date: string }>(l: T[]) => [...l].sort((a, b) => (a.date < b.date ? 1 : -1));
    expensesStore.set({ expenses: sort([...(er.data ?? []).map(rowToExpense), ...expensesStore.get().expenses]) });
    incomeStore.set({ income: sort([...(ir.data ?? []).map(rowToIncome), ...incomeStore.get().income]) });
    window.localStorage.setItem(flag, "done");
    setCounts(null);
    toast.success("Your existing data was imported.");
  };

  return (
    <div className="card-surface mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" role="region" aria-label="Import existing data">
      <div className="min-w-0">
        <p className="font-semibold">Import data saved on this device?</p>
        <p className="text-sm text-muted-foreground">
          We found {counts.e.length} expense{counts.e.length === 1 ? "" : "s"} and {counts.i.length} income entr
          {counts.i.length === 1 ? "y" : "ies"} from before you had an account.
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="ghost" className="min-h-11" onClick={dismiss} disabled={busy}>Not now</Button>
        <Button className="min-h-11" onClick={runImport} disabled={busy}>
          <Upload className="size-4" aria-hidden="true" /> {busy ? "Importing…" : "Import"}
        </Button>
      </div>
    </div>
  );
}
