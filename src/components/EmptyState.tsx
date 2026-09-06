import { Link } from "@tanstack/react-router";
import { Plus, Receipt, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title = "No expenses yet",
  description = "Start by adding your first expense to see your spending here.",
  showAction = true,
  actionLabel = "Add Expense",
  variant = "empty",
  onAction,
  className,
}: {
  title?: string;
  description?: string;
  showAction?: boolean;
  actionLabel?: string;
  variant?: "empty" | "search";
  onAction?: () => void;
  className?: string;
}) {
  const Icon = variant === "search" ? SearchX : Receipt;

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/40 px-5 py-10 text-center sm:py-12 ${className ?? ""}`}
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground"
      >
        <Icon className="size-6" />
      </span>
      <div>
        <p className="text-base font-semibold text-foreground">{title}</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{description}</p>
      </div>
      {showAction &&
        (onAction ? (
          <Button variant="outline" className="mt-2 min-h-11" onClick={onAction}>
            {actionLabel}
          </Button>
        ) : (
          <Button asChild className="mt-2 min-h-11">
            <Link to="/add">
              <Plus className="size-4" aria-hidden="true" /> {actionLabel}
            </Link>
          </Button>
        ))}
    </div>
  );
}
