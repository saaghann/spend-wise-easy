import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { ExpenseForm } from "@/components/ExpenseForm";
import { addExpense } from "@/lib/expenses";

export const Route = createFileRoute("/_authenticated/add")({
  head: () => ({
    meta: [
      { title: "Add Expense — SpendWise" },
      {
        name: "description",
        content: "Record a new expense with amount, category, date, payment method and notes.",
      },
      { property: "og:title", content: "Add Expense — SpendWise" },
      {
        property: "og:description",
        content: "Add a new expense in a few seconds and keep your dashboard up to date.",
      },
    ],
  }),
  component: AddExpensePage,
});

function AddExpensePage() {
  const navigate = useNavigate();

  return (
    <AppLayout>
      <PageHeader title="Add Expense" subtitle="Log what you spent — it takes a few seconds." />
      <div className="card-surface max-w-2xl p-4 sm:p-6">
        <ExpenseForm
          submitLabel="Add expense"
          onSubmit={async (values) => {
            if (!(await addExpense(values))) return;
            toast.success("Expense added successfully.");
            navigate({ to: "/" });
          }}
          onCancel={() => navigate({ to: "/transactions" })}
        />
      </div>
    </AppLayout>
  );
}
