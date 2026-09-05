import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { ConfirmDialog } from "@/components/DeleteExpenseDialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCIES, setSettings, useSettings } from "@/lib/settings";
import { clearExpenses, PAYMENT_METHODS, useExpenses } from "@/lib/expenses";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — SpendWise Preferences" },
      {
        name: "description",
        content: "Choose your currency, switch dark mode and clear your expense data.",
      },
      { property: "og:title", content: "Settings — SpendWise Preferences" },
      {
        property: "og:description",
        content: "Currency, display preferences, dark mode and data controls.",
      },
    ],
  }),
  component: SettingsPage,
});

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div>
        <Label className="text-sm font-medium">{label}</Label>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function SettingsPage() {
  const settings = useSettings();
  const expenses = useExpenses();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <AppLayout>
      <PageHeader title="Settings" subtitle="Personalise SpendWise to suit you." />

      <div className="grid max-w-2xl gap-4">
        <section className="card-surface px-5 py-1">
          <div className="divide-y divide-border">
            <Row label="Currency" hint="Used everywhere amounts are shown.">
              <Select value={settings.currency} onValueChange={(v) => setSettings({ currency: v })}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.symbol} {c.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
            <Row label="Show decimals" hint="Display paise/cents in amounts.">
              <Switch
                checked={settings.showDecimals}
                onCheckedChange={(v) => setSettings({ showDecimals: v })}
              />
            </Row>
            <Row label="Default payment method" hint="Pre-selected when adding an expense.">
              <Select
                value={settings.defaultPaymentMethod}
                onValueChange={(v) => setSettings({ defaultPaymentMethod: v })}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
            <Row label="Dark mode" hint="Switch to a darker colour scheme.">
              <Switch
                checked={settings.darkMode}
                onCheckedChange={(v) => setSettings({ darkMode: v })}
              />
            </Row>
          </div>
        </section>

        <section className="card-surface p-5">
          <h2 className="text-base font-semibold">Data</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You currently have {expenses.length} saved expense{expenses.length === 1 ? "" : "s"}.
            Clearing removes them all, including the sample data.
          </p>
          <Button
            variant="destructive"
            className="mt-4"
            onClick={() => setConfirmClear(true)}
            disabled={expenses.length === 0}
          >
            Clear all expense data
          </Button>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear all expense data?"
        description="Every expense will be permanently deleted. This cannot be undone."
        confirmLabel="Clear everything"
        onConfirm={() => {
          clearExpenses();
          setConfirmClear(false);
          toast.success("All expense data cleared");
        }}
      />
    </AppLayout>
  );
}
