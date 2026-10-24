import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertCircle, Download, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { ConfirmDialog } from "@/components/DeleteExpenseDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIES, deleteExpense, useExpenses, useExpensesLoaded } from "@/lib/expenses";
import { useIncome, useIncomeLoaded } from "@/lib/income";
import { exportExpensesCSV, exportIncomeCSV } from "@/lib/csv";
import { formatMoney, useSettings } from "@/lib/settings";

export const Route = createFileRoute("/_authenticated/transactions")({
  head: () => ({
    meta: [
      { title: "Transactions — SpendWise Expense History" },
      {
        name: "description",
        content: "Search, filter, sort, edit and delete every expense you have recorded.",
      },
      { property: "og:title", content: "Transactions — SpendWise Expense History" },
      {
        property: "og:description",
        content: "Search, filter and manage your full expense history in one place.",
      },
    ],
  }),
  component: TransactionsPage,
});

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

function TransactionsPage() {
  const expenses = useExpenses();
  const income = useIncome();
  const expensesLoaded = useExpensesLoaded();
  const incomeLoaded = useIncomeLoaded();
  const loaded = expensesLoaded && incomeLoaded;
  const settings = useSettings();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [type, setType] = useState<"all" | "expenses" | "income">("all");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const money = (n: number) => formatMoney(n, settings);
  const invalidRange = Boolean(from && to && to < from);
  const hasFilters = Boolean(query || category !== "all" || from || to || type !== "all");

  const clearFilters = () => {
    setQuery("");
    setCategory("all");
    setFrom("");
    setTo("");
    setType("all");
  };

  const filtered = useMemo(() => {
    if (invalidRange) return [];
    const q = query.trim().toLowerCase();
    return expenses
      .filter((e) =>
        q ? e.title.toLowerCase().includes(q) || e.notes?.toLowerCase().includes(q) : true,
      )
      .filter((e) => (category === "all" ? true : e.category === category))
      .filter((e) => (from ? e.date >= from : true))
      .filter((e) => (to ? e.date <= to : true))
      .sort((a, b) => (sort === "newest" ? (a.date < b.date ? 1 : -1) : a.date > b.date ? 1 : -1));
  }, [expenses, query, category, from, to, sort, invalidRange]);

  const filteredIncome = useMemo(() => {
    if (invalidRange || type === "expenses") return [];
    const q = query.trim().toLowerCase();
    return income
      .filter((e) =>
        q ? e.title.toLowerCase().includes(q) || e.notes?.toLowerCase().includes(q) : true,
      )
      .filter((e) => (category === "all" ? true : e.category === category))
      .filter((e) => (from ? e.date >= from : true))
      .filter((e) => (to ? e.date <= to : true))
      .sort((a, b) => (sort === "newest" ? (a.date < b.date ? 1 : -1) : a.date > b.date ? 1 : -1));
  }, [income, query, category, from, to, sort, invalidRange, type]);

  const visibleExpenses = type === "income" ? [] : filtered;
  const total = visibleExpenses.reduce((s, e) => s + e.amount, 0);
  const incomeTotal = filteredIncome.reduce((s, e) => s + e.amount, 0);
  const nothingToShow = visibleExpenses.length === 0 && filteredIncome.length === 0;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const id = pendingDelete;
    setPendingDelete(null);
    if (await deleteExpense(id)) toast.success("Expense deleted successfully.");
  };

  const actions = (id: string) => (
    <div className="flex shrink-0 gap-1">
      <Button
        size="icon"
        variant="ghost"
        aria-label="Edit expense"
        className="min-h-11 min-w-11"
        onClick={() => navigate({ to: "/edit/$id", params: { id } })}
      >
        <Pencil className="size-4" aria-hidden="true" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Delete expense"
        className="min-h-11 min-w-11"
        onClick={() => setPendingDelete(id)}
      >
        <Trash2 className="size-4 text-destructive" aria-hidden="true" />
      </Button>
    </div>
  );

  return (
    <AppLayout>
      <PageHeader
        title="Transactions"
        subtitle={`${visibleExpenses.length} expense${
          visibleExpenses.length === 1 ? "" : "s"
        } · ${money(total)}${
          filteredIncome.length ? ` · ${filteredIncome.length} income · ${money(incomeTotal)}` : ""
        }`}
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              className="min-h-11"
              disabled={visibleExpenses.length === 0 && filteredIncome.length === 0}
              onClick={() => {
                if (visibleExpenses.length) exportExpensesCSV(visibleExpenses);
                if (filteredIncome.length) exportIncomeCSV(filteredIncome);
                toast.success("Exported as CSV.");
              }}
            >
              <Download className="size-4" aria-hidden="true" /> Export CSV
            </Button>
            <Button asChild className="min-h-11">
              <Link to="/add">
                <Plus className="size-4" aria-hidden="true" /> Add Expense
              </Link>
            </Button>
          </div>
        }
      />

      <div className="card-surface mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <div className="grid gap-2 sm:col-span-2 xl:col-span-1">
            <Label htmlFor="search">Search</Label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="search"
                className="min-h-11 pr-9 pl-9"
                placeholder="Search expenses"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="type-filter">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
              <SelectTrigger id="type-filter" className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="expenses">Expenses</SelectItem>
                <SelectItem value="income">Income</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="category-filter">Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="category-filter" className="min-h-11 w-full">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="from-date">From Date</Label>
            <Input
              id="from-date"
              type="date"
              placeholder="Start date"
              max={to || undefined}
              value={from}
              className="min-h-11"
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="to-date">To Date</Label>
            <Input
              id="to-date"
              type="date"
              placeholder="End date"
              min={from || undefined}
              value={to}
              aria-invalid={invalidRange}
              className="min-h-11"
              onChange={(e) => setTo(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="sort">Sort</Label>
            <Select value={sort} onValueChange={(v) => setSort(v as "newest" | "oldest")}>
              <SelectTrigger id="sort" className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {invalidRange && (
          <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>"To Date" is earlier than "From Date". Please pick a later end date.</span>
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            className="min-h-10"
            disabled={!hasFilters}
            onClick={clearFilters}
          >
            Clear Filters
          </Button>
        </div>
      </div>

      {!loaded ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : expenses.length === 0 && income.length === 0 ? (
        <EmptyState />
      ) : nothingToShow ? (
        <EmptyState
          title="No matching expenses"
          description="Try changing your search or filters."
          variant="search"
          actionLabel="Clear Filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="grid gap-4">
          {/* Desktop table */}
          <div className={`card-surface hidden overflow-hidden ${visibleExpenses.length ? "md:block" : ""}`}>
            <table className="w-full text-sm">
              <caption className="sr-only">Your recorded expenses</caption>
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Expense
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Payment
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
                {visibleExpenses.map((e) => (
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
                    <td className="px-4 py-3 text-muted-foreground">{e.payment_method}</td>
                    <td className="px-4 py-3 text-right text-base font-bold tabular-nums">
                      {money(e.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">{actions(e.id)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className={`grid gap-3 md:hidden ${visibleExpenses.length ? "" : "hidden"}`}>
            {visibleExpenses.map((e) => (
              <li key={e.id} className="card-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{e.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {formatDate(e.date)} · {e.payment_method}
                    </p>
                  </div>
                  <span className="shrink-0 text-lg font-bold tabular-nums">{money(e.amount)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <Badge variant="secondary">{e.category}</Badge>
                  {actions(e.id)}
                </div>
              </li>
            ))}
          </ul>

          {filteredIncome.length > 0 && (
            <section className="grid gap-3">
              <h2 className="text-base font-semibold">Income</h2>
              <ul className="grid gap-3">
                {filteredIncome.map((e) => (
                  <li key={e.id} className="card-surface flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{e.title}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {formatDate(e.date)} · {e.category}
                      </p>
                    </div>
                    <span className="shrink-0 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{money(e.amount)}
                    </span>
                  </li>
                ))}
              </ul>
              <Link to="/income" className="text-sm font-medium text-primary hover:underline">
                Manage income
              </Link>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => !o && setPendingDelete(null)}
        title="Delete this expense?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </AppLayout>
  );
}
