import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { MonthSelector } from "@/components/MonthSelector";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { byCategory, CATEGORY_COLORS, useExpenses } from "@/lib/expenses";
import { inMonth, totalOf, useIncome } from "@/lib/income";
import { currentMonth, lastMonths, monthLabel, shortMonthLabel } from "@/lib/budget";
import { exportExpensesCSV, exportIncomeCSV } from "@/lib/csv";
import { formatMoney, useSettings } from "@/lib/settings";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports — SpendWise Monthly Summary" },
      {
        name: "description",
        content:
          "Review income, expenses, net balance and category spending for any month, and export as CSV.",
      },
      { property: "og:title", content: "Reports — SpendWise Monthly Summary" },
      {
        property: "og:description",
        content: "Monthly income vs expenses, top categories and averages in one clean view.",
      },
    ],
  }),
  component: ReportsPage,
});

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  fontSize: 13,
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="card-surface min-w-0 p-3.5 sm:p-4">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
      <p
        className={`mt-1 truncate text-lg font-bold tracking-tight sm:text-xl ${
          tone === "up"
            ? "text-emerald-600 dark:text-emerald-400"
            : tone === "down"
              ? "text-destructive"
              : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function ReportsPage() {
  const expenses = useExpenses();
  const income = useIncome();
  const settings = useSettings();
  const [month, setMonth] = useState(currentMonth());
  const money = (n: number) => formatMoney(n, settings);

  const monthExpenses = useMemo(() => inMonth(expenses, month), [expenses, month]);
  const monthIncome = useMemo(() => inMonth(income, month), [income, month]);

  const totalExpenses = totalOf(monthExpenses);
  const totalIncome = totalOf(monthIncome);
  const categories = byCategory(monthExpenses);
  const topCategory = categories[0];
  const highest = [...monthExpenses].sort((a, b) => b.amount - a.amount)[0];
  const average = monthExpenses.length ? totalExpenses / monthExpenses.length : 0;

  const trend = useMemo(
    () =>
      lastMonths(6, month).map((key) => ({
        label: shortMonthLabel(key),
        income: totalOf(inMonth(income, key)),
        expenses: totalOf(inMonth(expenses, key)),
      })),
    [expenses, income, month],
  );

  const hasData = monthExpenses.length > 0 || monthIncome.length > 0;

  return (
    <AppLayout>
      <PageHeader
        title="Reports"
        subtitle={`Summary for ${monthLabel(month)}.`}
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              className="min-h-11"
              disabled={monthExpenses.length === 0}
              onClick={() => {
                exportExpensesCSV(monthExpenses, `spendwise-expenses-${month}.csv`);
                toast.success("Expenses exported as CSV.");
              }}
            >
              <Download className="size-4" aria-hidden="true" /> Expenses CSV
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              disabled={monthIncome.length === 0}
              onClick={() => {
                exportIncomeCSV(monthIncome, `spendwise-income-${month}.csv`);
                toast.success("Income exported as CSV.");
              }}
            >
              <Download className="size-4" aria-hidden="true" /> Income CSV
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <MonthSelector month={month} onChange={setMonth} />
      </div>

      {!hasData ? (
        <EmptyState
          title="No data available for this month."
          description="Add an expense or income entry for this month to see the report."
          actionLabel="Add Expense"
        />
      ) : (
        <div className="grid gap-3 sm:gap-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Stat label="Total income" value={money(totalIncome)} tone="up" />
            <Stat label="Total expenses" value={money(totalExpenses)} tone="down" />
            <Stat label="Net balance" value={money(totalIncome - totalExpenses)} />
            <Stat
              label="Transactions"
              value={String(monthExpenses.length + monthIncome.length)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <Stat
              label="Highest spending category"
              value={topCategory ? `${topCategory.category} · ${money(topCategory.amount)}` : "—"}
            />
            <Stat
              label="Highest expense"
              value={highest ? `${highest.title} · ${money(highest.amount)}` : "—"}
            />
            <Stat label="Average expense" value={money(Math.round(average))} />
          </div>

          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            <div className="card-surface min-w-0 overflow-hidden p-4 sm:p-5">
              <h2 className="text-base font-semibold">Income vs Expenses</h2>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ left: -16, right: 4 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      interval={0}
                      tickMargin={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      width={54}
                      tickFormatter={(v: number) =>
                        v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)" }}
                      formatter={(v: number) => money(v)}
                      contentStyle={tooltipStyle}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="income" name="Income" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill="var(--chart-1)"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface min-w-0 overflow-hidden p-4 sm:p-5">
              <h2 className="text-base font-semibold">Spending by Category</h2>
              {categories.length === 0 ? (
                <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground">
                  No spending recorded this month.
                </div>
              ) : (
                <>
                  <div className="mt-4 h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categories}
                          dataKey="amount"
                          nameKey="category"
                          innerRadius="55%"
                          outerRadius="85%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {categories.map((c) => (
                            <Cell
                              key={c.category}
                              fill={CATEGORY_COLORS[c.category] ?? "var(--chart-9)"}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => money(v)} contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {categories.map((c) => (
                      <li
                        key={c.category}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ background: CATEGORY_COLORS[c.category] ?? "var(--chart-9)" }}
                          />
                          <span className="truncate text-muted-foreground">{c.category}</span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">{money(c.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
