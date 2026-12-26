"use client";

import type { CSSProperties } from "react";
import { Info, Minus, Plus, RotateCcw } from "lucide-react";
import {
  DEFAULT_MAX_BYPASS_MINUTES,
  MAX_MAX_BYPASS_MINUTES,
  MIN_MAX_BYPASS_MINUTES,
} from "@/config/app";
import { cn } from "@/lib/utils";

export function clampBypassMinutes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAX_BYPASS_MINUTES;
  return Math.min(MAX_MAX_BYPASS_MINUTES, Math.max(MIN_MAX_BYPASS_MINUTES, Math.round(value)));
}

interface BypassCapControlProps {
  value: number;
  onChange: (next: number) => void;
  /** Prefix for generated input ids when more than one control is rendered. */
  idPrefix?: string;
}

export function BypassCapControl({ value, onChange, idPrefix = "bypass-cap" }: BypassCapControlProps) {
  const sliderId = `${idPrefix}-slider`;
  const noteId = `${idPrefix}-note`;
  const safeValue = clampBypassMinutes(value);
  const fillPercent =
    ((safeValue - MIN_MAX_BYPASS_MINUTES) /
      (MAX_MAX_BYPASS_MINUTES - MIN_MAX_BYPASS_MINUTES)) *
    100;
  const isDefault = safeValue === DEFAULT_MAX_BYPASS_MINUTES;

  function setValue(next: number) {
    onChange(clampBypassMinutes(next));
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <button
          type="button"
          onClick={() => setValue(safeValue - 1)}
          disabled={safeValue <= MIN_MAX_BYPASS_MINUTES}
          aria-label="Decrease bypass cap by 1 minute"
          className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 outline-none transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>

        <div className="min-w-0 text-center" aria-live="polite" aria-atomic="true">
          <p className="text-3xl font-semibold leading-none tracking-tight text-slate-950 tabular-nums sm:text-4xl">
            {safeValue}
            <span className="ml-1 text-base font-medium text-slate-600 sm:text-lg">min</span>
          </p>
          <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Max extra drive
          </p>
        </div>

        <button
          type="button"
          onClick={() => setValue(safeValue + 1)}
          disabled={safeValue >= MAX_MAX_BYPASS_MINUTES}
          aria-label="Increase bypass cap by 1 minute"
          className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 outline-none transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4">
        <label
          htmlFor={sliderId}
          className="block text-sm font-semibold text-slate-900 sm:text-base"
        >
          Adjust bypass cap
        </label>
        <input
          id={sliderId}
          type="range"
          min={MIN_MAX_BYPASS_MINUTES}
          max={MAX_MAX_BYPASS_MINUTES}
          step={1}
          value={safeValue}
          onChange={(event) => setValue(Number(event.target.value))}
          aria-valuetext={`${safeValue} minutes`}
          aria-describedby={noteId}
          className="bypass-range mt-1 w-full"
          style={{ "--bypass-fill": `${fillPercent}%` } as CSSProperties}
        />
        <div className="flex justify-between text-xs font-medium tabular-nums text-slate-500">
          <span>{MIN_MAX_BYPASS_MINUTES} min (nearest only)</span>
          <span>{MAX_MAX_BYPASS_MINUTES} min</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setValue(DEFAULT_MAX_BYPASS_MINUTES)}
        disabled={isDefault}
        className={cn(
          "mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:text-base",
          isDefault
            ? "cursor-default border-slate-200 bg-slate-50 text-slate-500"
            : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50",
        )}
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        Reset to default ({DEFAULT_MAX_BYPASS_MINUTES} min)
      </button>

      <div
        id={noteId}
        className="mt-5 rounded-2xl border border-warning-border bg-warning-soft p-4 text-sm leading-relaxed text-amber-950"
      >
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p>
              <span className="font-semibold">Illustrative assumption.</span> This limit is not a
              clinical or policy threshold. TraumaMatch drives past the nearest hospital only when
              the fastest hospital that can treat the injuries and is PM-RAHAT designated is no
              more than this many minutes farther.
            </p>
            <p className="mt-2">
              If the extra drive is longer, TraumaMatch recommends stabilising at the nearest
              hospital first and alerting a capable, designated hospital for transfer.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
