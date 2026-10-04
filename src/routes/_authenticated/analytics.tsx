import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_COLORS, useExpenses, useExpensesLoaded } from "@/lib/expenses";
import {
  budgetStatus,
  currentMonth,
  lastMonths,
  monthLabel,
  useBudgets,
} from "@/lib/budget";
import { formatMoney, useSettings } from "@/lib/settings";
import { downloadCSV, toCSV } from "@/lib/csv";
import { detectAnomalies } from "@/lib/stats";
import {
  categoryShares,
  inPeriod,
  isAll,
  monthOverMonth,
  overview,
  patterns,
  trendSeries,
  type TrendMode,
} from "@/lib/analytics";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — SpendWise Spending Insights" },
      {
        name: "description",
        content:
          "Explore spending trends, category breakdowns, largest expenses and budget performance from your own data.",
      },
      { property: "og:title", content: "Analytics — SpendWise Spending Insights" },
      {
        property: "og:description",
        content: "Month-over-month comparisons, spending patterns and smart insights.",
      },
    ],
  }),
  component: AnalyticsPage,
});

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  fontSize: 13,
};

function Card({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <section className="card-surface min-w-0 overflow-hidden p-4 sm:p-5">
      {title && <h2 className="text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-surface min-w-0 p-3.5 sm:p-4">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
      <p className="mt-1 truncate text-lg font-bold tracking-tight sm:text-xl">{value}</p>
    </div>
  );
}

function AnalyticsPage() {
  const expenses = useExpenses();
  const loaded = useExpensesLoaded();
  const settings = useSettings();
  const budgets = useBudgets();
  const [period, setPeriod] = useState<string>(currentMonth());
  const [mode, setMode] = useState<TrendMode>("monthly");
  const money = (n: number) => formatMoney(Math.round(n), settings);

  const periodOptions = useMemo(() => lastMonths(12).slice().reverse(), []);
  const entries = useMemo(() => inPeriod(expenses, period), [expenses, period]);
  const stats = useMemo(() => overview(entries), [entries]);
  const shares = useMemo(() => categoryShares(entries), [entries]);
  const mom = useMemo(
    () => monthOverMonth(expenses, isAll(period) ? currentMonth() : period),
    [expenses, period],
  );
  const pat = useMemo(() => patterns(entries), [entries]);
  const series = useMemo(() => trendSeries(expenses, mode, period), [expenses, mode, period]);

  const budgetMonth = isAll(period) ? currentMonth() : period;
  const budget = budgets[budgetMonth] ?? settings.defaultBudget;
  const spentInBudgetMonth = expenses
    .filter((e) => e.date.startsWith(budgetMonth))
    .reduce((s, e) => s + e.amount, 0);
  const status = budgetStatus(budget, spentInBudgetMonth);
  const statusLabel =
    budget <= 0
      ? "No budget set"
      : status.level === "over"
        ? "Over budget"
        : status.level === "warning"
          ? "Near budget limit"
          : "Under budget";

  const periodLabel = isAll(period) ? "all available data" : monthLabel(period);

  const insights: string[] = [];
  if (entries.length > 0) {
    if (stats.topCategory) {
      insights.push(
        `You spent ${money(stats.topCategory.amount)} on ${stats.topCategory.category}, making it your highest spending category.`,
      );
    }
    insights.push(`Your average expense is ${money(stats.average)} across ${entries.length} transactions.`);
    if (!isAll(period)) {
      if (mom.hasPrevious && mom.percent !== null) {
        insights.push(
          `Spending ${mom.diff >= 0 ? "increased" : "decreased"} by ${money(Math.abs(mom.diff))} (${Math.abs(mom.percent).toFixed(1)}%) compared with ${monthLabel(mom.prevMonth)}.`,
        );
      } else {
        insights.push("Not enough previous-month data for comparison.");
      }
    }
    if (pat.commonPayment) {
      insights.push(
        `${pat.commonPayment.value} was your most frequently used payment method (${pat.commonPayment.count} times).`,
      );
    }
    if (budget > 0) {
      insights.push(
        `You have used ${status.percent}% of your ${monthLabel(budgetMonth)} budget of ${money(budget)}.`,
      );
    }
  }

  const exportAnalytics = () => {
    const csv = toCSV(
      ["Category", "Total spending", "Percentage", "Transaction count"],
      shares.map((c) => [c.category, c.amount, `${c.percent.toFixed(1)}%`, c.count]),
    );
    downloadCSV(`spendwise-analytics-${period}.csv`, csv);
    toast.success("Analytics exported as CSV.");
  };

  return (
    <AppLayout>
      <PageHeader
        title="Analytics"
        subtitle={`Spending insights for ${periodLabel}.`}
        action={
          <Button
            variant="outline"
            className="min-h-11 w-full sm:w-auto"
            disabled={shares.length === 0}
            onClick={exportAnalytics}
          >
            <Download className="size-4" aria-hidden="true" /> Export CSV
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:max-w-xs">
        <div className="grid gap-1.5">
          <Label htmlFor="analytics-period">Period</Label>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger id="analytics-period" className="min-h-11 w-full">
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All available data</SelectItem>
              {periodOptions.map((m) => (
                <SelectItem key={m} value={m}>
                  {monthLabel(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!loaded ? (
        <p className="text-sm text-muted-foreground">Loading analytics…</p>
      ) : entries.length === 0 ? (
        <EmptyState
          title="Not enough data yet"
          description="Add a few expenses to see spending analytics."
          actionLabel="Add Expense"
        />
      ) : (
        <div className="grid gap-3 sm:gap-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Stat label="Total spending" value={money(stats.total)} />
            <Stat label="Average monthly" value={money(stats.monthlyAverage)} />
            <Stat label="Average daily" value={money(stats.dailyAverage)} />
            <Stat
              label="Largest expense"
              value={stats.largest ? money(stats.largest.amount) : "—"}
            />
          </div>

          <Card title="Month-over-month">
            {isAll(period) ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Select a specific month to compare it with the previous month.
              </p>
            ) : !mom.hasPrevious ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Not enough previous-month data for comparison.
              </p>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">{monthLabel(mom.prevMonth)}</p>
                  <p className="text-lg font-bold">{money(mom.previous)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{monthLabel(period)}</p>
                  <p className="text-lg font-bold">{money(mom.current)}</p>
                </div>
                <div className="sm:col-span-1">
                  <p className="text-xs text-muted-foreground">Difference</p>
                  <p
                    className={`text-lg font-bold ${mom.diff >= 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}
                  >
                    {mom.diff >= 0 ? "+" : "−"}
                    {money(Math.abs(mom.diff))}
                    {mom.percent !== null && ` (${Math.abs(mom.percent).toFixed(1)}%)`}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground sm:col-span-3">
                  {`Spending ${mom.diff >= 0 ? "increased" : "decreased"} by ${money(Math.abs(mom.diff))}${
                    mom.percent !== null ? ` (${Math.abs(mom.percent).toFixed(1)}%)` : ""
                  } compared with last month.`}
                </p>
              </div>
            )}
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Spending trend</h2>
              <div className="flex gap-1 rounded-lg border border-border p-1">
                {(["daily", "weekly", "monthly"] as TrendMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    aria-pressed={mode === m}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                      mode === m
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: -16, right: 4 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={10}
                    interval="preserveStartEnd"
                    tickMargin={8}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    width={54}
                    tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    formatter={(v: number) => money(v)}
                    contentStyle={tooltipStyle}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    name="Spending"
                    stroke="var(--chart-1)"
                    fill="var(--chart-1)"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            <Card title="Category analysis">
              {stats.topCategory && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {stats.topCategory.category} is your highest spending category for this period.
                </p>
              )}
              <ul className="mt-4 grid gap-3">
                {shares.map((c) => (
                  <li key={c.category} className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: CATEGORY_COLORS[c.category] ?? "var(--chart-9)" }}
                        />
                        <span className="truncate">{c.category}</span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {money(c.amount)} · {c.percent.toFixed(1)}%
                      </span>
                    </div>
                    <Progress value={Math.min(100, c.percent)} className="h-1.5" />
                  </li>
                ))}
              </ul>
            </Card>

            <Card title="Largest expenses">
              <ul className="mt-3 grid gap-2">
                {stats.top5.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{e.title}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {e.category} · {e.date}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums">
                      {money(e.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            <Card title="Budget performance">
              {budget <= 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  No budget set for {monthLabel(budgetMonth)}.
                </p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-muted-foreground">{monthLabel(budgetMonth)}</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Budget</p>
                      <p className="font-semibold">{money(budget)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Spent</p>
                      <p className="font-semibold">{money(spentInBudgetMonth)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Remaining</p>
                      <p className="font-semibold">{money(status.remaining)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Used</p>
                      <p className="font-semibold">{status.percent}%</p>
                    </div>
                  </div>
                  <Progress value={Math.min(100, status.percent)} className="mt-3 h-2" />
                  <p className="mt-2 text-sm font-medium">{statusLabel}</p>
                </>
              )}
            </Card>

            <Card title="Spending patterns">
              <ul className="mt-3 grid gap-2 text-sm">
                {pat.highestDay && (
                  <li className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Highest spending day</span>
                    <span className="font-medium">
                      {pat.highestDay.date} · {money(pat.highestDay.amount)}
                    </span>
                  </li>
                )}
                {pat.commonCategory && (
                  <li className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Most common category</span>
                    <span className="font-medium">
                      {pat.commonCategory.value} ({pat.commonCategory.count})
                    </span>
                  </li>
                )}
                {pat.commonPayment && (
                  <li className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Most used payment method</span>
                    <span className="font-medium">
                      {pat.commonPayment.value} ({pat.commonPayment.count})
                    </span>
                  </li>
                )}
                <li className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Transactions</span>
                  <span className="font-medium">{pat.count}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Average transaction</span>
                  <span className="font-medium">{money(pat.average)}</span>
                </li>
              </ul>
            </Card>
          </div>

          {(() => {
            const cards: { label: string; value: string; note: string }[] = [];
            if (stats.topCategory)
              cards.push({
                label: "Biggest Spending Category",
                value: stats.topCategory.category,
                note: `${money(stats.topCategory.amount)} · ${shares[0]?.percent.toFixed(1)}% of spending`,
              });
            if (stats.largest)
              cards.push({ label: "Largest Expense", value: money(stats.largest.amount), note: stats.largest.title });
            if (!isAll(period) && mom.hasPrevious && mom.percent !== null)
              cards.push({
                label: "Month-over-Month",
                value: `${mom.diff >= 0 ? "+" : "−"}${Math.abs(mom.percent).toFixed(1)}%`,
                note: `${money(Math.abs(mom.diff))} ${mom.diff >= 0 ? "more" : "less"} than last month`,
              });
            if (budget > 0)
              cards.push({ label: "Budget Status", value: statusLabel, note: `${status.percent}% used` });
            const anomalies = detectAnomalies(expenses, entries);
            if (anomalies)
              cards.push({
                label: "Unusual Spending",
                value: anomalies.length ? `${anomalies.length} flagged` : "None",
                note: anomalies[0]
                  ? `${anomalies[0].title}: ${anomalies[0].ratio}× ${anomalies[0].category} average`
                  : "Nothing stands out from your usual spending",
              });
            return cards.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                {cards.slice(0, 5).map((c) => (
                  <div key={c.label} className="card-surface min-w-0 p-3.5 sm:p-4">
                    <p className="text-xs font-medium text-muted-foreground">{c.label}</p>
                    <p className="mt-1 truncate text-lg font-bold">{c.value}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{c.note}</p>
                  </div>
                ))}
              </div>
            ) : null;
          })()}

          <Card title="Smart Insights">
            <ul className="mt-3 grid gap-2">
              {insights.map((text) => (
                <li
                  key={text}
                  className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground"
                >
                  {text}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="size-4 text-muted-foreground" aria-hidden="true" /> AI Insights
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              AI insights are not configured yet. Smart Insights are currently based on your
              spending data.
            </p>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
