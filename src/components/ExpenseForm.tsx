import { useState } from "react";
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
import { CATEGORIES, PAYMENT_METHODS, type Expense } from "@/lib/expenses";
import { useSettings } from "@/lib/settings";

export type ExpenseFormValues = Omit<Expense, "id" | "created_at" | "updated_at">;

type Errors = Partial<Record<keyof ExpenseFormValues, string>>;

export function ExpenseForm({
  initial,
  submitLabel = "Save expense",
  onSubmit,
  onCancel,
}: {
  initial?: Partial<ExpenseFormValues>;
  submitLabel?: string;
  onSubmit: (values: ExpenseFormValues) => void | Promise<void>;
  onCancel?: () => void;
}) {
  const settings = useSettings();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState(
    initial?.payment_method ?? settings.defaultPaymentMethod,
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const validate = (): Errors => {
    const next: Errors = {};
    if (!title.trim()) next.title = "Expense name is required";
    else if (title.trim().length > 80) next.title = "Keep the name under 80 characters";
    const value = Number(amount);
    if (!amount.trim() || Number.isNaN(value) || value <= 0)
      next.amount = "Amount must be greater than 0";
    if (!category) next.category = "Category is required";
    if (!date) next.date = "Date is required";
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
        payment_method: paymentMethod,
        notes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const errorText = (msg?: string) =>
    msg ? <p className="text-sm text-destructive">{msg}</p> : null;

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="title">Expense name</Label>
        <Input
          id="title"
          value={title}
          maxLength={80}
          placeholder="e.g. Lunch at cafe"
          onChange={(e) => setTitle(e.target.value)}
        />
        {errorText(errors.title)}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="amount">Amount</Label>
          <Input
            id="amount"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          {errorText(errors.amount)}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {errorText(errors.date)}
        </div>

        <div className="grid gap-2">
          <Label>Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errorText(errors.category)}
        </div>

        <div className="grid gap-2">
          <Label>Payment method</Label>
          <Select value={paymentMethod} onValueChange={setPaymentMethod}>
            <SelectTrigger>
              <SelectValue placeholder="Select method" />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="notes">Notes (optional)</Label>
        <Textarea
          id="notes"
          rows={3}
          maxLength={300}
          value={notes}
          placeholder="Anything worth remembering about this expense"
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
