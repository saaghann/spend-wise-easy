import { Link } from "@tanstack/react-router";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title = "No expenses yet",
  description = "Start by adding your first expense to see your spending here.",
  showAction = true,
}: {
  title?: string;
  description?: string;
  showAction?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Receipt className="size-6" />
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      </div>
      {showAction && (
        <Button asChild className="mt-2">
          <Link to="/add">Add Your First Expense</Link>
        </Button>
      )}
    </div>
  );
}
