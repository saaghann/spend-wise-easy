import type { Expense } from "@/lib/expenses";
import type { Income } from "@/lib/income";
import { buildFinanceContext } from "@/lib/stats";

type ExpenseRecord = Pick<Expense, "id" | "title" | "amount" | "category" | "date" | "payment_method">;
type IncomeRecord = Pick<Income, "title" | "amount" | "category" | "date">;
type ProfileSettings = { currency: string; default_budget: number } | null;

/** Build the AI payload only from rows already scoped by the authenticated database client. */
export function buildAuthenticatedFinanceContext({
  expenses,
  income,
  month,
  budget,
  profile,
}: {
  expenses: ExpenseRecord[];
  income: IncomeRecord[];
  month: string;
  budget: number | null;
  profile: ProfileSettings;
}) {
  const safeExpenses: Expense[] = expenses.map((expense) => ({
    ...expense,
    title: expense.title.slice(0, 120),
    category: expense.category.slice(0, 80),
    payment_method: expense.payment_method.slice(0, 80),
    notes: "",
    created_at: "",
    updated_at: "",
  }));
  const safeIncome: Income[] = income.map((entry) => ({
    ...entry,
    title: entry.title.slice(0, 120),
    category: entry.category.slice(0, 80),
    notes: "",
    created_at: "",
    updated_at: "",
  }));

  return buildFinanceContext({
    expenses: safeExpenses,
    income: safeIncome,
    month,
    budget: budget ?? profile?.default_budget ?? 20_000,
    currency: profile?.currency.slice(0, 8) ?? "INR",
  });
}