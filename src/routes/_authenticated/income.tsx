import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { ConfirmDialog } from "@/components/DeleteExpenseDialog";
import { IncomeForm } from "@/components/IncomeForm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  addIncome,
  deleteIncome,
  updateIncome,
  useIncome,
  useIncomeLoaded,
  type Income,
} from "@/lib/income";
import { exportIncomeCSV } from "@/lib/csv";
import { formatMoney, useSettings } from "@/lib/settings";

export const Route = createFileRoute("/_authenticated/income")({
  head: () => ({
    meta: [
      { title: "Income — SpendWise Earnings History" },
      {
        name: "description",
        content: "Record salary, freelance and other income, and review your earning history.",
      },
      { property: "og:title", content: "Income — SpendWise Earnings History" },
      {
        property: "og:description",
        content: "Add, edit and delete income entries and export them as CSV.",
      },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { new?: boolean } =>
    s["new"] === true || s["new"] === "true" ? { new: true } : {},
  component: IncomePage,
});

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

function IncomePage() {
  const income = useIncome();
  const loaded = useIncomeLoaded();
  const settings = useSettings();
  const money = (n: number) => formatMoney(n, settings);

  const [editing, setEditing] = useState<Income | null>(null);
  const search = Route.useSearch();
  const [adding, setAdding] = useState(Boolean(search.new));
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...income].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [income],
  );
  const total = sorted.reduce((s, e) => s + e.amount, 0);

  return (
    <AppLayout>
      <PageHeader
        title="Income"
        subtitle={`${sorted.length} entr${sorted.length === 1 ? "y" : "ies"} · ${money(total)} total`}
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              className="min-h-11"
              disabled={sorted.length === 0}
              onClick={() => {
                exportIncomeCSV(sorted);
                toast.success("Income exported as CSV.");
              }}
            >
              <Download className="size-4" aria-hidden="true" /> Export CSV
            </Button>
            <Button className="min-h-11" onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden="true" /> Add Income
            </Button>
          </div>
        }
      />

      {!loaded ? (
        <div className="grid gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          title="No income recorded yet."
          description="Add your salary, freelance work or any other earnings to see them here."
          actionLabel="Add Income"
          onAction={() => setAdding(true)}
        />
      ) : (
        <>
          <div className="card-surface hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Your recorded income</caption>
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Source
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Amount
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sorted.map((e) => (
                  <tr key={e.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {formatDate(e.date)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{e.title}</p>
                      {e.notes && <p className="mt-0.5 text-xs text-muted-foreground">{e.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">{e.category}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{money(e.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Edit income"
                          className="min-h-11 min-w-11"
                          onClick={() => setEditing(e)}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete income"
                          className="min-h-11 min-w-11"
                          onClick={() => setPendingDelete(e.id)}
                        >
                          <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-3 md:hidden">
            {sorted.map((e) => (
              <li key={e.id} className="card-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{e.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {formatDate(e.date)}
                    </p>
                  </div>
                  <span className="shrink-0 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{money(e.amount)}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <Badge variant="secondary">{e.category}</Badge>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit income"
                      className="min-h-11 min-w-11"
                      onClick={() => setEditing(e)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete income"
                      className="min-h-11 min-w-11"
                      onClick={() => setPendingDelete(e.id)}
                    >
                      <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog
        open={adding || editing !== null}
        onOpenChange={(o) => {
          if (!o) {
            setAdding(false);
            setEditing(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit income" : "Add income"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the details and save your changes."
                : "Record money that came in — it takes a few seconds."}
            </DialogDescription>
          </DialogHeader>
          <IncomeForm
            key={editing?.id ?? "new"}
            {...(editing ? { initial: editing } : {})}
            submitLabel={editing ? "Save changes" : "Add income"}
            onSubmit={async (values) => {
              if (editing) {
                if (!(await updateIncome(editing.id, values))) return;
                toast.success("Income updated successfully.");
              } else {
                if (!(await addIncome(values))) return;
                toast.success("Income added successfully.");
              }
              setAdding(false);
              setEditing(null);
            }}
            onCancel={() => {
              setAdding(false);
              setEditing(null);
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => !o && setPendingDelete(null)}
        title="Delete this income entry?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={async () => {
          const id = pendingDelete;
          setPendingDelete(null);
          if (id && (await deleteIncome(id))) toast.success("Income deleted successfully.");
        }}
      />
    </AppLayout>
  );
}
