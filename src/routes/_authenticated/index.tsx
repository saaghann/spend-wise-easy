import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarDays,
  Receipt,
  TrendingDown,
  TrendingUp,
  Plus,
  Wallet,
  Pencil,
} from "lucide-react";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { ImportLocalBanner, WelcomeCard } from "@/components/Onboarding";
import { MonthSelector } from "@/components/MonthSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  byCategory,
  CATEGORY_COLORS,
  summarize,
  useExpenses,
  useExpensesLoaded,
} from "@/lib/expenses";
import { inMonth, totalOf, useIncome } from "@/lib/income";
import {
  budgetStatus,
  currentMonth,
  lastMonths,
  monthLabel,
  setBudget,
  shortMonthLabel,
  useBudgets,
} from "@/lib/budget";
import { formatMoney, useSettings } from "@/lib/settings";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "SpendWise Dashboard — Income, Expenses and Budget" },
      {
        name: "description",
        content:
          "See your net balance, income, expenses and monthly budget at a glance with simple charts.",
      },
      { property: "og:title", content: "SpendWise Dashboard — Income, Expenses and Budget" },
      {
        property: "og:description",
        content: "A clean personal finance dashboard with balance, budget and monthly charts.",
      },
    ],
  }),
  component: Dashboard,
});

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  fontSize: 13,
};

function StatCard({
  label,
  value,
  icon: Icon,
  loading,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  loading: boolean;
  tone?: "up" | "down";
}) {
  return (
    <div className="card-surface flex h-full min-w-0 flex-col justify-between gap-2 p-3.5 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground sm:size-9"
        >
          <Icon className="size-3.5 sm:size-4.5" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-7 w-24" />
      ) : (
        <p
          className={`truncate text-xl font-bold tracking-tight sm:text-2xl ${
            tone === "up"
              ? "text-emerald-600 dark:text-emerald-400"
              : tone === "down"
                ? "text-destructive"
                : ""
          }`}
        >
          {value}
        </p>
      )}
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card-surface min-w-0 overflow-hidden p-4 sm:p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function NoChartData({ message }: { message: string }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}

function BudgetCard({ month, spent }: { month: string; spent: number }) {
  const settings = useSettings();
  const budgets = useBudgets();
  const budget = budgets[month] ?? settings.defaultBudget;
  const { percent, remaining, level, message } = budgetStatus(budget, spent);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(budget));
  const [error, setError] = useState("");
  const money = (n: number) => formatMoney(n, settings);

  const save = () => {
    const value = Number(draft);
    if (draft.trim() === "" || Number.isNaN(value) || value < 0) {
      setError("Budget must be 0 or greater.");
      return;
    }
    setBudget(month, value);
    setError("");
    setEditing(false);
  };

  return (
    <div className="card-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Monthly Budget · {monthLabel(month)}</h2>
        <Button
          variant="ghost"
          size="sm"
          className="min-h-10"
          onClick={() => {
            setDraft(String(budget));
            setEditing((v) => !v);
          }}
        >
          <Pencil className="size-4" aria-hidden="true" /> {editing ? "Close" : "Set budget"}
        </Button>
      </div>

      {editing && (
        <div className="mt-3 grid gap-2 sm:max-w-sm">
          <Label htmlFor="budget-amount">Budget for {monthLabel(month)}</Label>
          <div className="flex gap-2">
            <Input
              id="budget-amount"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              className="min-h-11"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button className="min-h-11" onClick={save}>
              Save
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-xs text-muted-foreground">Budget</p>
          <p className="font-bold tabular-nums">{money(budget)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Spent</p>
          <p className="font-bold tabular-nums">{money(spent)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Remaining</p>
          <p
            className={`font-bold tabular-nums ${remaining < 0 ? "text-destructive" : ""}`}
          >
            {money(remaining)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Used</p>
          <p className="font-bold tabular-nums">{percent}%</p>
        </div>
      </div>

      <Progress value={Math.min(percent, 100)} className="mt-4 h-2.5" />
      <p
        className={`mt-3 text-sm ${
          level === "over"
            ? "text-destructive"
            : level === "warning"
              ? "text-amber-600 dark:text-amber-400"
              : "text-muted-foreground"
        }`}
      >
        {message}
      </p>
    </div>
  );
}

function Dashboard() {
  const { user } = Route.useRouteContext();
  const expenses = useExpenses();
  const income = useIncome();
  const loaded = useExpensesLoaded();
  const settings = useSettings();
  const [month, setMonth] = useState(currentMonth());

  const stats = summarize(expenses);
  const totalIncome = totalOf(income);
  const balance = totalIncome - stats.total;

  const monthExpenses = useMemo(() => inMonth(expenses, month), [expenses, month]);
  const monthIncome = useMemo(() => inMonth(income, month), [income, month]);
  const monthExpenseTotal = totalOf(monthExpenses);
  const monthIncomeTotal = totalOf(monthIncome);

  const categories = byCategory(monthExpenses);
  const trend = useMemo(
    () =>
      lastMonths(6, month).map((key) => ({
        label: shortMonthLabel(key),
        income: totalOf(inMonth(income, key)),
        expenses: totalOf(inMonth(expenses, key)),
      })),
    [expenses, income, month],
  );
  const hasTrendData = trend.some((t) => t.income > 0 || t.expenses > 0);

  const recent = [...expenses]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 6);
  const money = (n: number) => formatMoney(n, settings);

  return (
    <AppLayout>
      <PageHeader
        title="Dashboard"
        subtitle="A quick look at where your money is going."
        action={
          <Button asChild className="min-h-11 w-full sm:w-auto">
            <Link to="/add">
              <Plus className="size-4" aria-hidden="true" /> Add Expense
            </Link>
          </Button>
        }
      />

      <ImportLocalBanner userId={user.id} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Net Balance (Income − Expenses)"
          value={money(balance)}
          icon={Wallet}
          loading={!loaded}
          tone={balance < 0 ? "down" : "up"}
        />
        <StatCard
          label="Total Income"
          value={money(totalIncome)}
          icon={TrendingUp}
          loading={!loaded}
        />
        <StatCard
          label="Total Expenses"
          value={money(stats.total)}
          icon={TrendingDown}
          loading={!loaded}
        />
        <StatCard
          label="This Month's Expenses"
          value={money(stats.thisMonth)}
          icon={CalendarDays}
          loading={!loaded}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 sm:mt-6">
        <MonthSelector month={month} onChange={setMonth} />
        <p className="text-sm text-muted-foreground">
          Today: <span className="font-semibold text-foreground">{money(stats.today)}</span> ·{" "}
          <Receipt className="inline size-3.5" aria-hidden="true" /> {stats.count} transactions
        </p>
      </div>

      <div className="mt-3 grid gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="card-surface grid grid-cols-3 gap-3 p-4 sm:p-5 lg:col-span-1 lg:grid-cols-1">
          <div>
            <p className="text-xs text-muted-foreground">Income this month</p>
            <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {money(monthIncomeTotal)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Expenses this month</p>
            <p className="text-lg font-bold tabular-nums">{money(monthExpenseTotal)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Net this month</p>
            <p
              className={`text-lg font-bold tabular-nums ${
                monthIncomeTotal - monthExpenseTotal < 0 ? "text-destructive" : ""
              }`}
            >
              {money(monthIncomeTotal - monthExpenseTotal)}
            </p>
          </div>
        </div>
        <div className="lg:col-span-2">
          <BudgetCard month={month} spent={monthExpenseTotal} />
        </div>
      </div>

      {loaded && expenses.length === 0 && income.length === 0 ? (
        <div className="mt-4 sm:mt-6">
          <WelcomeCard />
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-2">
          <div className="card-surface min-w-0 p-4 sm:p-5 lg:col-span-2 lg:order-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Recent Transactions</h2>
              <Link to="/transactions" className="text-sm font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            <ul className="mt-2 divide-y divide-border">
              {recent.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{e.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {new Date(e.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {e.payment_method}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                    <span className="text-sm font-bold tabular-nums">{money(e.amount)}</span>
                    <Badge variant="secondary" className="text-[11px]">
                      {e.category}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <ChartCard title={`Expenses by Category · ${monthLabel(month)}`}>
            {categories.length === 0 ? (
              <NoChartData message="No spending to break down for this month." />
            ) : (
              <>
                <div className="h-56 w-full sm:h-64">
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
                    <li key={c.category} className="flex items-center justify-between gap-2 text-sm">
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
          </ChartCard>

          <ChartCard title="Income vs Expenses">
            {!hasTrendData ? (
              <NoChartData message="No monthly activity recorded yet." />
            ) : (
              <div className="h-56 w-full sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ left: -16, right: 4 }}>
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
                    <Bar dataKey="income" name="Income" fill="var(--chart-2)" radius={[8, 8, 0, 0]} />
                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill="var(--primary)"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </div>
      )}
    </AppLayout>
  );
}
