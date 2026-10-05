import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { ExpenseForm } from "@/components/ExpenseForm";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { updateExpense, useExpenses, useExpensesLoaded } from "@/lib/expenses";

export const Route = createFileRoute("/_authenticated/edit/$id")({
  head: () => ({
    meta: [
      { title: "Edit Expense — SpendWise" },
      { name: "description", content: "Update the details of an expense you already recorded." },
      { property: "og:title", content: "Edit Expense — SpendWise" },
      {
        property: "og:description",
        content: "Change amount, category, date or notes of an expense.",
      },
    ],
  }),
  component: EditExpensePage,
});

function EditExpensePage() {
  const { id } = Route.useParams();
  const expenses = useExpenses();
  const loaded = useExpensesLoaded();
  const navigate = useNavigate();
  const expense = expenses.find((e) => e.id === id);

  return (
    <AppLayout>
      <PageHeader title="Edit Expense" subtitle="Update the details and save your changes." />
      <div className="max-w-2xl">
        {!loaded ? (
          <Skeleton className="h-96 w-full rounded-xl" />
        ) : !expense ? (
          <EmptyState
            title="Expense not found"
            description="It may have been deleted already."
            variant="search"
            actionLabel="Add Expense"
          />
        ) : (
          <div className="card-surface p-4 sm:p-6">
            <ExpenseForm
              initial={expense}
              submitLabel="Save changes"
              onSubmit={async (values) => {
                if (!(await updateExpense(expense.id, values))) return;
                toast.success("Expense updated successfully.");
                navigate({ to: "/transactions" });
              }}
              onCancel={() => navigate({ to: "/transactions" })}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
