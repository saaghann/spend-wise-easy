import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentMonth, monthLabel, shiftMonth } from "@/lib/budget";

export function MonthSelector({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  const atCurrent = month >= currentMonth();

  return (
    <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
      <Button
        size="icon"
        variant="ghost"
        aria-label="Previous month"
        className="min-h-11 min-w-11"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Button>
      <span className="min-w-36 text-center text-sm font-semibold">{monthLabel(month)}</span>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Next month"
        disabled={atCurrent}
        className="min-h-11 min-w-11"
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
