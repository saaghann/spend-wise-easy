import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INCOME_CATEGORIES, type Income } from "@/lib/income";
import { currencySymbol, useSettings } from "@/lib/settings";

export type IncomeFormValues = Omit<Income, "id" | "created_at" | "updated_at">;

type Errors = Partial<Record<keyof IncomeFormValues, string>>;

const today = () => new Date().toISOString().slice(0, 10);

export function IncomeForm({
  initial,
  submitLabel = "Save income",
  onSubmit,
  onCancel,
}: {
  initial?: Partial<IncomeFormValues>;
  submitLabel?: string;
  onSubmit: (values: IncomeFormValues) => void | Promise<void>;
  onCancel?: () => void;
}) {
  const settings = useSettings();
  const symbol = currencySymbol(settings.currency);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [date, setDate] = useState(initial?.date ?? today());
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const validate = (): Errors => {
    const next: Errors = {};
    if (!title.trim()) next.title = "Please enter an income name.";
    else if (title.trim().length > 80) next.title = "Please keep the name under 80 characters.";
    const value = Number(amount);
    if (!amount.trim()) next.amount = `Please enter an amount greater than ${symbol}0.`;
    else if (Number.isNaN(value) || value <= 0)
      next.amount = `Amount must be greater than ${symbol}0.`;
    if (!category) next.category = "Please select a source type.";
    if (!date) next.date = "Please choose a date.";
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        amount: Number(amount),
        category,
        date,
        notes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const errorText = (id: string, msg?: string) =>
    msg ? (
      <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-destructive">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{msg}</span>
      </p>
    ) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="income-title">Income source name</Label>
        <Input
          id="income-title"
          value={title}
          maxLength={80}
          placeholder="e.g. Monthly salary"
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "income-title-error" : undefined}
          className="min-h-11"
          onChange={(e) => setTitle(e.target.value)}
        />
        {errorText("income-title-error", errors.title)}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="income-amount">Amount</Label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
            >
              {symbol}
            </span>
            <Input
              id="income-amount"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              aria-invalid={!!errors.amount}
              aria-describedby={errors.amount ? "income-amount-error" : undefined}
              className="min-h-11 pl-8"
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          {errorText("income-amount-error", errors.amount)}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="income-date">Date</Label>
          <Input
            id="income-date"
            type="date"
            value={date}
            aria-invalid={!!errors.date}
            aria-describedby={errors.date ? "income-date-error" : undefined}
            className="min-h-11"
            onChange={(e) => setDate(e.target.value)}
          />
          {errorText("income-date-error", errors.date)}
        </div>

        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="income-category">Source type</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger
              id="income-category"
              aria-invalid={!!errors.category}
              aria-describedby={errors.category ? "income-category-error" : undefined}
              className="min-h-11 w-full"
            >
              <SelectValue placeholder="Select source type" />
            </SelectTrigger>
            <SelectContent>
              {INCOME_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errorText("income-category-error", errors.category)}
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="income-notes">Notes (optional)</Label>
        <Textarea
          id="income-notes"
          rows={3}
          maxLength={300}
          value={notes}
          placeholder="Anything worth remembering about this income"
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button type="submit" disabled={saving} className="min-h-11 sm:min-w-40">
          {saving ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
