import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { number: 1, label: "Injuries" },
  { number: 2, label: "Location" },
  { number: 3, label: "Hospital" },
] as const;

export function StepProgress({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Assessment progress">
      {STEPS.map((step) => {
        const isComplete = step.number < current;
        const isCurrent = step.number === current;

        return (
          <li
            key={step.number}
            aria-current={isCurrent ? "step" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors sm:px-3",
              isCurrent && "bg-slate-900 text-white shadow-sm",
              isComplete && "bg-safe-soft text-safe-strong",
              !isCurrent && !isComplete && "bg-white text-slate-600 ring-1 ring-slate-200",
            )}
          >
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                isCurrent && "bg-white/15 text-white",
                isComplete && "bg-safe text-white",
                !isCurrent && !isComplete && "bg-slate-100 text-slate-600",
              )}
              aria-hidden="true"
            >
              {isComplete ? <Check className="size-3.5" strokeWidth={3} /> : step.number}
            </span>
            <span className="truncate">{step.label}</span>
            <span className="sr-only">
              {isComplete ? " (completed)" : isCurrent ? " (current step)" : " (upcoming)"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
