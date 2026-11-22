/** Tiny CSV helper used by the export buttons. */
function escapeCell(value: unknown) {
  let text = value === undefined || value === null ? "" : String(value);
  if (typeof value === "string" && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCSV(headers: string[], rows: unknown[][]) {
  return [headers, ...rows].map((row) => row.map(escapeCell).join(",")).join("\n");
}

export function downloadCSV(filename: string, csv: string) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

type ExpenseRow = {
  date: string;
  title: string;
  amount: number;
  category: string;
  payment_method: string;
  notes?: string;
};

export function exportExpensesCSV(expenses: ExpenseRow[], filename = "spendwise-expenses.csv") {
  const csv = toCSV(
    ["Date", "Expense name", "Amount", "Category", "Payment method", "Notes"],
    expenses.map((e) => [e.date, e.title, e.amount, e.category, e.payment_method, e.notes ?? ""]),
  );
  downloadCSV(filename, csv);
}

type IncomeRow = { date: string; title: string; amount: number; category: string; notes?: string };

export function exportIncomeCSV(income: IncomeRow[], filename = "spendwise-income.csv") {
  const csv = toCSV(
    ["Date", "Income source", "Amount", "Category", "Notes"],
    income.map((i) => [i.date, i.title, i.amount, i.category, i.notes ?? ""]),
  );
  downloadCSV(filename, csv);
}
