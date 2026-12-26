"use client";

import { ArrowRight, Check, RotateCcw, Stethoscope } from "lucide-react";
import {
  INJURY_CONFIG,
  INJURY_IDS,
  MAX_SELECTED_INJURIES,
  type InjuryId,
} from "@/config/injuries";
import { getInjuryRequirementSummary } from "@/lib/capabilities";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { INJURY_ICONS } from "@/components/responder/injury-icons";

interface StepInjuriesProps {
  selected: InjuryId[];
  onChange: (next: InjuryId[]) => void;
  onContinue: () => void;
}

const LIMIT_NOTE_ID = "injury-limit-note";

export function StepInjuries({ selected, onChange, onContinue }: StepInjuriesProps) {
  const selectedSet = new Set(selected);
  const isAtLimit = selected.length >= MAX_SELECTED_INJURIES;
  const requirementLabels = getInjuryRequirementSummary(selected);

  function toggleInjury(injuryId: InjuryId) {
    if (selectedSet.has(injuryId)) {
      onChange(selected.filter((id) => id !== injuryId));
      return;
    }
    if (selected.length >= MAX_SELECTED_INJURIES) return;
    onChange([...selected, injuryId]);
  }

  return (
    <section aria-labelledby="injuries-heading" className="pt-6 sm:pt-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-danger-strong sm:text-sm">
          Road crash response
        </p>
        <h1
          id="injuries-heading"
          className="mt-3 text-3xl font-semibold leading-[1.12] tracking-tight text-slate-950 sm:text-4xl"
        >
          Find the right hospital.
          <span className="block text-slate-500">Not just the nearest.</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
          Select the injuries you can see. TraumaMatch looks for hospitals that can treat them
          and are designated under PM-RAHAT for cashless care.
        </p>
      </div>

      <div className="mt-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">
            What injuries do you see?
          </h2>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">
            Choose what you can see. You do not need a medical diagnosis.
          </p>
        </div>
        <p className="hidden shrink-0 text-sm font-medium tabular-nums text-slate-600 sm:block">
          {selected.length} of {MAX_SELECTED_INJURIES} selected
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {INJURY_IDS.map((injuryId, index) => {
          const config = INJURY_CONFIG[injuryId];
          const Icon = INJURY_ICONS[injuryId];
          const isSelected = selectedSet.has(injuryId);
          const isDisabled = !isSelected && isAtLimit;
          const isLastCard = index === INJURY_IDS.length - 1;

          return (
            <button
              key={injuryId}
              type="button"
              aria-pressed={isSelected}
              aria-describedby={isAtLimit ? LIMIT_NOTE_ID : undefined}
              disabled={isDisabled}
              onClick={() => toggleInjury(injuryId)}
              className={cn(
                "group relative flex min-h-[148px] w-full flex-col items-start justify-between gap-4 rounded-2xl border bg-white p-4 text-left shadow-card outline-none transition-[transform,border-color,background-color,box-shadow] duration-200",
                "focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2",
                isSelected
                  ? "border-danger-border bg-danger-soft ring-2 ring-danger/15"
                  : "border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg motion-reduce:hover:translate-y-0",
                isDisabled && "cursor-not-allowed opacity-55 shadow-none hover:translate-y-0 hover:border-slate-200 hover:shadow-none",
                isLastCard && "col-span-2 sm:col-span-1",
              )}
            >
              <span className="flex w-full items-start justify-between gap-2">
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-xl transition-colors",
                    isSelected
                      ? "bg-danger-strong text-white"
                      : "bg-slate-100 text-slate-700 group-hover:bg-slate-200",
                  )}
                  aria-hidden="true"
                >
                  <Icon className="size-6" strokeWidth={2} />
                </span>
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full border-2 transition-colors",
                    isSelected
                      ? "border-danger-strong bg-danger-strong text-white"
                      : "border-slate-300 bg-white text-transparent",
                  )}
                  aria-hidden="true"
                >
                  <Check className="size-4" strokeWidth={3} />
                </span>
              </span>

              <span className="flex flex-col gap-1">
                <span className="text-base font-semibold leading-snug tracking-tight text-slate-950 sm:text-lg">
                  {config.label}
                </span>
                <span
                  className={cn(
                    "text-xs leading-snug sm:text-sm",
                    isSelected ? "text-slate-700" : "text-slate-600",
                  )}
                >
                  Needs: {config.capacityHint}
                </span>
                <span className="sr-only">{config.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      <p
        id={LIMIT_NOTE_ID}
        className={cn(
          "mt-4 flex items-start gap-2 text-sm leading-relaxed sm:hidden",
          isAtLimit ? "font-medium text-danger-strong" : "text-slate-600",
        )}
        role="status"
      >
        {isAtLimit
          ? "Maximum 3 injuries selected. Deselect one to choose another."
          : `Up to 3 injuries. ${selected.length} of ${MAX_SELECTED_INJURIES} selected.`}
      </p>
      <p
        className={cn(
          "mt-4 hidden items-start gap-2 text-sm leading-relaxed sm:flex",
          isAtLimit ? "font-medium text-danger-strong" : "text-slate-600",
        )}
        aria-live="polite"
      >
        {isAtLimit
          ? "Maximum 3 injuries selected. Deselect one to choose another."
          : "Up to 3 injuries. Select the most serious injuries you can identify."}
      </p>

      <div
        className={cn(
          "mt-5 rounded-2xl border bg-white px-4 py-4 transition-colors sm:px-5",
          requirementLabels.length > 0 ? "border-slate-200 shadow-card" : "border-dashed border-slate-300 bg-white/60",
        )}
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe-strong">
            <Stethoscope className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">Care needed for this selection</p>
            {requirementLabels.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-2" aria-label="Required hospital capabilities">
                {requirementLabels.map((label) => (
                  <li
                    key={label}
                    className="inline-flex min-h-8 items-center rounded-full border border-safe-border bg-safe-soft px-3 py-1 text-xs font-medium text-safe-strong sm:text-sm"
                  >
                    {label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Select one or more injuries and the hospital capabilities you need will appear
                here.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {selected.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onChange([])}
              className="min-h-14 w-full rounded-xl px-4 text-base font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950 sm:w-auto"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Clear selection
            </Button>
          ) : (
            <p className="text-sm text-slate-600">Select at least one injury to continue.</p>
          )}
        </div>

        <Button
          type="button"
          onClick={onContinue}
          disabled={selected.length === 0}
          className="min-h-14 w-full rounded-xl bg-slate-900 px-6 text-base font-semibold text-white hover:bg-slate-800 sm:w-auto sm:min-w-44"
        >
          Continue
          <ArrowRight className="size-5" aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
}
