import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Loader2, RotateCcw, Send, Trash2, TrendingUp, AlertTriangle, FileText } from "lucide-react";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { MonthSelector } from "@/components/MonthSelector";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useExpenses } from "@/lib/expenses";
import { useIncome } from "@/lib/income";
import { currentMonth, monthLabel, useBudgets } from "@/lib/budget";
import { formatMoney, useSettings } from "@/lib/settings";
import { buildFinanceContext } from "@/lib/stats";
import { askAssistant, getAiStatus } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: [
      { title: "AI Assistant — SpendWise" },
      { name: "description", content: "Ask questions about your own spending and income, answered from your SpendWise data." },
      { property: "og:title", content: "AI Assistant — SpendWise" },
      { property: "og:description", content: "Chat about your spending, get a monthly summary, and spot unusual expenses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssistantPage,
});

type Msg = { role: "user" | "assistant"; content: string };

const QUICK = [
  "Where did I spend the most?",
  "Compare this month vs last month",
  "What is my largest expense?",
  "How much did I spend on Food?",
  "Am I within my budget?",
  "Summarize this month",
];

const ERRORS: Record<string, string> = {
  not_configured: "AI Assistant is not configured yet.",
  credits: "AI usage limit reached for this workspace. Please try again later.",
  rate: "AI service is busy. Please wait a moment and retry.",
  unavailable: "AI service is temporarily unavailable.",
};

function AssistantPage() {
  const expenses = useExpenses();
  const income = useIncome();
  const settings = useSettings();
  const budgets = useBudgets();
  const [month, setMonth] = useState(currentMonth());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<{ text?: string; error?: string; loading?: boolean }>({});
  const ask = useServerFn(askAssistant);
  const status = useServerFn(getAiStatus);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const money = (n: number) => formatMoney(Math.round(n), settings);

  useEffect(() => {
    let active = true;
    status()
      .then((r) => {
        if (active) setConfigured(r.configured);
      })
      .catch(() => {
        if (active) setConfigured(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const budget = budgets[month] ?? settings.defaultBudget;
  const context = useMemo(
    () => buildFinanceContext({ expenses, income, month, budget, currency: settings.currency }),
    [expenses, income, month, budget, settings.currency],
  );

  const send = async (history: Msg[]) => {
    setLoading(true);
    setError(null);
    try {
      const r = await ask({
        data: {
          month,
          messages: history.filter((message) => message.role === "user").slice(-30),
        },
      });
      if (r.ok) setMessages([...history, { role: "assistant", content: r.text }]);
      else setError(r.error);
    } catch {
      setError("unavailable");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const submit = (text: string) => {
    const q = text.trim();
    if (!q || loading) return;
    const history = [...messages, { role: "user" as const, content: q }];
    setMessages(history);
    setInput("");
    void send(history);
  };

  const generateSummary = async () => {
    setSummary({ loading: true });
    try {
      const r = await ask({
        data: {
          month,
          messages: [
            {
              role: "user",
              content: `Write a concise monthly summary for ${monthLabel(month)}: 3–4 short sentences explaining income vs expenses, top category, budget status, month-over-month change, and any notable pattern or unusual expense. Facts only.`,
            },
          ],
        },
      });
      setSummary(r.ok ? { text: r.text } : { error: r.error });
    } catch {
      setSummary({ error: "unavailable" });
    }
  };

  const m = context.month;
  const top = m.category_totals[0];
  const largest = m.largest_expenses[0];
  const mom = context.month_over_month;
  const fc = context.forecast;
  const anomalies = context.unusual_expenses;
  const disabled = configured === false;

  return (
    <AppLayout>
      <PageHeader title="AI Assistant" subtitle="Ask questions about your SpendWise data." />

      <div className="mb-4">
        <MonthSelector month={month} onChange={setMonth} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Chat */}
        <section className="card-surface flex min-w-0 flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Bot className="size-4 text-primary" aria-hidden="true" /> Chat
            </h2>
            <Button
              variant="ghost"
              size="sm"
              className="min-h-9"
              disabled={messages.length === 0 || loading}
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" /> Clear
            </Button>
          </div>

          <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading || disabled}
                onClick={() => submit(q)}
                className="shrink-0 rounded-full border border-border bg-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex max-h-[55vh] min-h-64 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4" aria-live="polite">
            {disabled && (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                AI Assistant is not configured yet. Smart Insights on the Analytics page still work from your data.
              </p>
            )}
            {!disabled && messages.length === 0 && !loading && (
              <p className="m-auto max-w-xs text-center text-sm text-muted-foreground">
                Ask about your spending, income or budget for {monthLabel(month)}.
              </p>
            )}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={
                  msg.role === "user"
                    ? "ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-primary-foreground"
                    : "mr-auto max-w-[92%] whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground"
                }
              >
                {msg.content}
              </div>
            ))}
            {loading && (
              <div className="mr-auto flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Thinking…
              </div>
            )}
            {error && (
              <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                <span>{ERRORS[error] ?? ERRORS["unavailable"]}</span>
                {error !== "not_configured" && (
                  <Button size="sm" variant="outline" className="min-h-9" onClick={() => void send(messages)}>
                    <RotateCcw className="size-4" aria-hidden="true" /> Retry
                  </Button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="flex items-end gap-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit(input);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">Your question</label>
            <Textarea
              id="chat-input"
              ref={inputRef}
              value={input}
              disabled={disabled}
              maxLength={500}
              rows={1}
              placeholder="Ask about your spending…"
              className="max-h-32 min-h-11 resize-none text-base sm:text-sm"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(input);
                }
              }}
            />
            <Button type="submit" size="icon" className="size-11 shrink-0" aria-label="Send" disabled={loading || disabled || !input.trim()}>
              <Send className="size-4" aria-hidden="true" />
            </Button>
          </form>
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            AI insights are based on the data available in SpendWise and may contain errors. They are for informational purposes only.
          </p>
        </section>

        <div className="grid content-start gap-4">
          {/* Monthly summary */}
          <section className="card-surface p-4">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <FileText className="size-4 text-muted-foreground" aria-hidden="true" /> AI Monthly Summary
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">Monthly Overview · {monthLabel(month)}</p>
            {m.transaction_count === 0 && m.income === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No data available for this month.</p>
            ) : (
              <>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Income</dt><dd className="text-right font-medium">{money(m.income)}</dd>
                  <dt className="text-muted-foreground">Expenses</dt><dd className="text-right font-medium">{money(m.expenses)}</dd>
                  <dt className="text-muted-foreground">Net Balance</dt><dd className="text-right font-medium">{money(m.net_balance)}</dd>
                  <dt className="text-muted-foreground">Top Category</dt><dd className="truncate text-right font-medium">{top?.category ?? "—"}</dd>
                  <dt className="text-muted-foreground">Largest Expense</dt><dd className="truncate text-right font-medium">{largest ? `${largest.title} — ${money(largest.amount)}` : "—"}</dd>
                  <dt className="text-muted-foreground">Budget</dt><dd className="text-right font-medium">{budget > 0 ? `${money(m.expenses)} / ${money(budget)}` : "Not set"}</dd>
                  <dt className="text-muted-foreground">vs last month</dt>
                  <dd className="text-right font-medium">
                    {mom.has_previous_data && mom.expense_change_percent !== null
                      ? `${mom.expense_change >= 0 ? "+" : "−"}${Math.abs(mom.expense_change_percent).toFixed(1)}%`
                      : "Not enough data"}
                  </dd>
                </dl>
                {summary.text && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">{summary.text}</p>}
                {summary.error && (
                  <p role="alert" className="mt-3 text-sm text-destructive">{ERRORS[summary.error] ?? ERRORS["unavailable"]}</p>
                )}
                <Button className="mt-3 min-h-11 w-full" variant="outline" disabled={disabled || summary.loading} onClick={() => void generateSummary()}>
                  {summary.loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Bot className="size-4" aria-hidden="true" />}
                  {summary.error ? "Retry summary" : "Generate summary"}
                </Button>
              </>
            )}
          </section>

          {/* Forecast */}
          <section className="card-surface p-4">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <TrendingUp className="size-4 text-muted-foreground" aria-hidden="true" /> Estimated Monthly Spending
            </h2>
            {!fc ? (
              <p className="mt-2 text-sm text-muted-foreground">Estimates are available for the current month only.</p>
            ) : !fc.ready ? (
              <p className="mt-2 text-sm text-muted-foreground">Not enough days or spending this month for an estimate yet.</p>
            ) : (
              <>
                <p className="mt-2 text-2xl font-bold">{money(fc.estimate)} <span className="text-xs font-medium text-muted-foreground">Estimated</span></p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {money(fc.spent)} spent in {fc.elapsed} days ÷ {fc.elapsed} × {fc.daysInMonth} days. This is a simple projection based on your spending so far. Actual spending may differ.
                </p>
              </>
            )}
          </section>

          {/* Unusual spending */}
          <section className="card-surface p-4">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <AlertTriangle className="size-4 text-muted-foreground" aria-hidden="true" /> Unusual Spending
            </h2>
            {anomalies === null ? (
              <p className="mt-2 text-sm text-muted-foreground">Not enough historical data to identify unusual spending.</p>
            ) : anomalies.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No expenses this month stand out from your usual spending.</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {anomalies.map((a) => (
                  <li key={a.id} className="rounded-lg border border-border p-3 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="truncate font-medium">{a.title}</span>
                      <span className="shrink-0 font-bold">{money(a.amount)}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      This expense is significantly higher than your usual spending in {a.category} ({a.ratio}× your average of {money(a.categoryAverage)}).
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Flagged when ≥ 2× the category mean and more than 2 standard deviations above it (needs 3+ past entries).</p>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
