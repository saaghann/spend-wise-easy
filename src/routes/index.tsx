import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarDays, IndianRupee, Receipt, TrendingUp, Plus } from "lucide-react";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  byCategory,
  byMonth,
  CATEGORY_COLORS,
  summarize,
  useExpenses,
  useExpensesLoaded,
} from "@/lib/expenses";
import { formatMoney, useSettings } from "@/lib/settings";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SpendWise Dashboard — Track Your Daily Expenses" },
      {
        name: "description",
        content:
          "See total, monthly and daily spending at a glance with simple category and monthly charts.",
      },
      { property: "og:title", content: "SpendWise Dashboard — Track Your Daily Expenses" },
      {
        property: "og:description",
        content: "A clean expense tracker with totals, category breakdown and monthly charts.",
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
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  loading: boolean;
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
        <p className="truncate text-xl font-bold tracking-tight sm:text-2xl">{value}</p>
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

function Dashboard() {
  const expenses = useExpenses();
  const loaded = useExpensesLoaded();
  const settings = useSettings();
  const stats = summarize(expenses);
  const categories = byCategory(expenses);
  const months = byMonth(expenses);
  const hasMonthData = months.some((m) => m.amount > 0);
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Total Expenses"
          value={money(stats.total)}
          icon={IndianRupee}
          loading={!loaded}
        />
        <StatCard
          label="This Month"
          value={money(stats.thisMonth)}
          icon={CalendarDays}
          loading={!loaded}
        />
        <StatCard label="Today" value={money(stats.today)} icon={TrendingUp} loading={!loaded} />
        <StatCard
          label="Transactions"
          value={String(stats.count)}
          icon={Receipt}
          loading={!loaded}
        />
      </div>

      {loaded && expenses.length === 0 ? (
        <div className="mt-4 sm:mt-6">
          <EmptyState />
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

          <ChartCard title="Expenses by Category">
            {categories.length === 0 ? (
              <NoChartData message="No spending to break down yet." />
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

          <ChartCard title="Monthly Spending">
            {!hasMonthData ? (
              <NoChartData message="No monthly spending recorded yet." />
            ) : (
              <div className="h-56 w-full sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={months} margin={{ left: -16, right: 4 }}>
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
                    <Bar dataKey="amount" fill="var(--primary)" radius={[8, 8, 0, 0]} />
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
