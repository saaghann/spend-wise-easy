import type { Expense } from "@/lib/expenses";
import type { Income } from "@/lib/income";
import { buildFinanceContext } from "@/lib/stats";

type ExpenseRecord = Pick<Expense, "id" | "title" | "amount" | "category" | "date" | "payment_method">;
type IncomeRecord = Pick<Income, "id" | "title" | "amount" | "category" | "date">;
type ProfileSettings = { currency: string; default_budget: number } | null;

const EXPENSE_CATEGORIES = new Set([
  "Food", "Transportation", "Shopping", "Entertainment", "Bills", "Healthcare", "Education", "Travel", "Other",
]);
const INCOME_CATEGORIES = new Set(["Salary", "Freelance", "Business", "Investment", "Gift", "Other"]);
const PAYMENT_METHODS = new Set(["Cash", "Debit Card", "Credit Card", "UPI", "Bank Transfer", "Other"]);

function safeCurrency(value: string | undefined) {
  return value && /^[A-Z]{3}$/.test(value) ? value : "INR";
}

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
    title: "Expense",
    category: EXPENSE_CATEGORIES.has(expense.category) ? expense.category : "Other",
    payment_method: PAYMENT_METHODS.has(expense.payment_method) ? expense.payment_method : "Other",
    notes: "",
    created_at: "",
    updated_at: "",
  }));
  const safeIncome: Income[] = income.map((entry) => ({
    ...entry,
    title: "Income",
    category: INCOME_CATEGORIES.has(entry.category) ? entry.category : "Other",
    notes: "",
    created_at: "",
    updated_at: "",
  }));

  const context = buildFinanceContext({
    expenses: safeExpenses,
    income: safeIncome,
    month,
    budget: budget ?? profile?.default_budget ?? 20_000,
    currency: safeCurrency(profile?.currency),
  });

  return {
    ...context,
    month: {
      ...context.month,
      largest_expenses: context.month.largest_expenses.map((expense) => ({ ...expense, title: "Expense" })),
    },
    unusual_expenses: context.unusual_expenses?.map(({ id: _id, title: _title, ...expense }) => ({
      ...expense,
      title: "Expense",
    })) ?? null,
  };
}