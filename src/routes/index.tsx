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
    <div className="card-surface p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Icon className="size-4.5" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-28" />
      ) : (
        <p className="mt-3 text-2xl font-bold">{value}</p>
      )}
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card-surface p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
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
          <Button asChild>
            <Link to="/add">
              <Plus className="size-4" /> Add Expense
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
        <div className="mt-6">
          <EmptyState />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <ChartCard title="Expenses by Category">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="amount"
                    nameKey="category"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {categories.map((c) => (
                      <Cell key={c.category} fill={CATEGORY_COLORS[c.category] ?? "var(--chart-9)"} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => money(v)}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "var(--popover)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {categories.map((c) => (
                <li key={c.category} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: CATEGORY_COLORS[c.category] ?? "var(--chart-9)" }}
                    />
                    {c.category}
                  </span>
                  <span className="font-medium">{money(c.amount)}</span>
                </li>
              ))}
            </ul>
          </ChartCard>

          <ChartCard title="Monthly Spending">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months} margin={{ left: -10 }}>
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                    width={60}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    formatter={(v: number) => money(v)}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "var(--popover)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Bar dataKey="amount" fill="var(--primary)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <div className="card-surface p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Recent Transactions</h2>
              <Link to="/transactions" className="text-sm font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {recent.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(e.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {e.payment_method}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge variant="secondary">{e.category}</Badge>
                    <span className="font-semibold">{money(e.amount)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
