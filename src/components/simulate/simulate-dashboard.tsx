"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartColumn,
  Clock3,
  Equal,
  FlaskConical,
  Gauge,
  Info,
  MapPinned,
  RefreshCw,
  Route as RouteIcon,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import {
  DEFAULT_MAX_BYPASS_MINUTES,
  SIMULATION_POINT_COUNT,
  SIMULATION_SEED,
} from "@/config/app";
import { INJURY_CONFIG } from "@/config/injuries";
import { getInjuryRequirementSummary } from "@/lib/capabilities";
import { formatCoordinate } from "@/lib/geo";
import { getHospitalDataset, isSampleDataset } from "@/lib/hospitals";
import {
  runSimulation,
  type SimulationResult,
} from "@/lib/simulation";
import type { HospitalDataset } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  BypassCapControl,
  clampBypassMinutes,
} from "@/components/shared/bypass-cap-control";
import { SampleDataNotice } from "@/components/shared/sample-data-notice";
import { SimulationChart } from "@/components/simulate/simulation-chart";

type DatasetState =
  | { dataset: HospitalDataset; error: null }
  | { dataset: null; error: string };

type SimulationState =
  | { result: SimulationResult; error: null }
  | { result: null; error: string };

function loadDataset(): DatasetState {
  try {
    return { dataset: getHospitalDataset(), error: null };
  } catch (error) {
    return {
      dataset: null,
      error:
        error instanceof Error
          ? error.message
          : "The hospital dataset is missing or malformed.",
    };
  }
}

function computeSimulation(datasetState: DatasetState, maxBypassMinutes: number): SimulationState {
  if (!datasetState.dataset) {
    return { result: null, error: datasetState.error };
  }
  try {
    return {
      result: runSimulation({
        hospitals: datasetState.dataset.hospitals,
        bounds: datasetState.dataset.meta.area.bounds,
        areaName: datasetState.dataset.meta.area.name,
        injuries: datasetState.dataset.meta.demo_scenario.injuries,
        maxBypassMinutes,
        pointCount: SIMULATION_POINT_COUNT,
        seed: SIMULATION_SEED,
      }),
      error: null,
    };
  } catch (error) {
    return {
      result: null,
      error:
        error instanceof Error
          ? error.message
          : "Something went wrong while running the simulation.",
    };
  }
}

function formatMinutesValue(minutes: number): string {
  if (!Number.isFinite(minutes)) return "—";
  return minutes.toFixed(1);
}

function formatPercent(count: number, total: number): string {
  if (total <= 0) return "0%";
  if (count > 0 && count / total < 0.01) return "<1%";
  return `${Math.round((count * 100) / total)}%`;
}

interface SavingBadge {
  label: string;
  tone: "better" | "same" | "worse";
  icon: LucideIcon;
}

function getSavingBadge(minutesSaved: number): SavingBadge {
  if (minutesSaved > 0.05) {
    return {
      label: `${minutesSaved.toFixed(1)} min sooner`,
      tone: "better",
      icon: TrendingDown,
    };
  }
  if (minutesSaved < -0.05) {
    return {
      label: `${Math.abs(minutesSaved).toFixed(1)} min later`,
      tone: "worse",
      icon: TrendingUp,
    };
  }
  return { label: "Same time", tone: "same", icon: Equal };
}

interface TimeSummaryCardProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  traumaMatchMinutes: number;
  baselineMinutes: number;
  minutesSaved: number;
  unitLabel: string;
}

function TimeSummaryCard({
  title,
  subtitle,
  icon: Icon,
  traumaMatchMinutes,
  baselineMinutes,
  minutesSaved,
  unitLabel,
}: TimeSummaryCardProps) {
  const badge = getSavingBadge(minutesSaved);
  const BadgeIcon = badge.icon;

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-start gap-2.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe-strong">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-snug tracking-tight text-slate-950 sm:text-lg">
            {title}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">{subtitle}</p>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-safe-strong">
          TraumaMatch
        </p>
        <p className="mt-1 flex items-baseline gap-1.5 text-slate-950">
          <span className="text-4xl font-semibold leading-none tracking-tight tabular-nums sm:text-5xl">
            {formatMinutesValue(traumaMatchMinutes)}
          </span>
          <span className="text-base font-medium text-slate-600">min</span>
        </p>
      </div>

      <dl className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
        <dt className="text-xs font-medium text-slate-600 sm:text-sm">
          Nearest-hospital routing
        </dt>
        <dd className="text-sm font-semibold text-slate-800 tabular-nums sm:text-base">
          {formatMinutesValue(baselineMinutes)} min
        </dd>
      </dl>

      <p
        className={cn(
          "mt-auto flex items-center gap-1.5 pt-3 text-sm font-semibold",
          badge.tone === "better" && "text-safe-strong",
          badge.tone === "same" && "text-slate-600",
          badge.tone === "worse" && "text-amber-800",
        )}
      >
        <BadgeIcon className="size-4 shrink-0" aria-hidden="true" />
        <span>
          {badge.label} <span className="font-normal text-slate-600">at {unitLabel}</span>
        </span>
      </p>
    </article>
  );
}

interface OutcomeTileProps {
  label: string;
  count: number;
  total: number;
  icon: LucideIcon;
  tone: "sooner" | "same" | "later";
}

function OutcomeTile({ label, count, total, icon: Icon, tone }: OutcomeTileProps) {
  return (
    <div
      className={cn(
        "rounded-xl border p-2.5 sm:p-3",
        tone === "sooner" && "border-safe-border bg-safe-soft",
        tone === "same" && "border-slate-200 bg-slate-50",
        tone === "later" && "border-warning-border bg-warning-soft",
      )}
    >
      <dt
        className={cn(
          "flex items-center gap-1 text-[11px] font-semibold leading-tight sm:text-xs",
          tone === "sooner" && "text-safe-strong",
          tone === "same" && "text-slate-700",
          tone === "later" && "text-amber-900",
        )}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1.5 flex items-baseline gap-1">
        <span
          className={cn(
            "text-2xl font-semibold leading-none tracking-tight tabular-nums sm:text-3xl",
            tone === "sooner" && "text-safe-strong",
            tone === "same" && "text-slate-950",
            tone === "later" && "text-amber-900",
          )}
        >
          {count}
        </span>
        <span className="text-[11px] font-medium text-slate-600 tabular-nums sm:text-xs">
          {formatPercent(count, total)}
        </span>
      </dd>
    </div>
  );
}

function OutcomesCard({ result }: { result: SimulationResult }) {
  const { outcomes, planKinds, baselinePlanKinds, pointCount } = result;
  const baselineTransfer = baselinePlanKinds["stabilize-transfer"];
  const baselineNoCapable = baselinePlanKinds["no-capable"];

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:col-span-2 sm:p-5 lg:col-span-1">
      <div className="flex items-start gap-2.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <RouteIcon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-snug tracking-tight text-slate-950 sm:text-lg">
            Sooner, same, or later?
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            TraumaMatch travel time compared with nearest-hospital routing, point by point.
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        <OutcomeTile
          label="Sooner"
          count={outcomes.sooner}
          total={pointCount}
          icon={ArrowDownRight}
          tone="sooner"
        />
        <OutcomeTile
          label="Same"
          count={outcomes.same}
          total={pointCount}
          icon={Equal}
          tone="same"
        />
        <OutcomeTile
          label="Later"
          count={outcomes.later}
          total={pointCount}
          icon={ArrowUpRight}
          tone="later"
        />
      </dl>

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
        <p>
          <span className="font-semibold text-slate-800">TraumaMatch chose:</span>{" "}
          {planKinds.direct} direct, {planKinds.stabilizeTransfer} stabilise + transfer
          {planKinds.noMatch > 0 ? `, ${planKinds.noMatch} no match` : ""}.
        </p>
        <p>
          <span className="font-semibold text-slate-800">Nearest-routing baseline:</span>{" "}
          {baselinePlanKinds.direct} direct, {baselineTransfer} stabilise + transfer
          {baselineNoCapable > 0 ? `, ${baselineNoCapable} no capable hospital` : ""}.
        </p>
      </div>
    </article>
  );
}

export function SimulateDashboard() {
  const datasetState = useMemo(() => loadDataset(), []);
  const [maxBypassMinutes, setMaxBypassMinutes] = useState(DEFAULT_MAX_BYPASS_MINUTES);
  const [simulationState, setSimulationState] = useState<SimulationState>(() =>
    computeSimulation(datasetState, DEFAULT_MAX_BYPASS_MINUTES),
  );

  const handleBypassChange = useCallback(
    (next: number) => {
      const clamped = clampBypassMinutes(next);
      setMaxBypassMinutes(clamped);
      setSimulationState(computeSimulation(datasetState, clamped));
    },
    [datasetState],
  );

  const handleRetry = useCallback(() => {
    setSimulationState(computeSimulation(datasetState, maxBypassMinutes));
  }, [datasetState, maxBypassMinutes]);

  const dataset = datasetState.dataset;
  const area = dataset?.meta.area ?? null;
  const result = simulationState.result;
  const error = simulationState.error;
  const referenceInjuries = dataset?.meta.demo_scenario.injuries ?? [];
  const demoLocationLabel = dataset?.meta.demo_scenario.location.label ?? null;
  const referenceLabels = referenceInjuries
    .map((injuryId) => INJURY_CONFIG[injuryId].label)
    .join(" + ");
  const referenceRequirements = getInjuryRequirementSummary(referenceInjuries).join(", ");

  return (
    <section
      aria-labelledby="simulate-heading"
      className="safe-bottom-padding mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 sm:pt-6"
    >
      <div className="max-w-3xl">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-safe-strong sm:text-sm">
          <ChartColumn className="size-4" aria-hidden="true" />
          Pilot area simulation
        </p>
        <h1
          id="simulate-heading"
          className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl"
        >
          Is TraumaMatch faster than going to the nearest hospital?
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          We simulated {result?.pointCount ?? SIMULATION_POINT_COUNT} random crash points across{" "}
          {area?.name ?? "the pilot area"} and compared modelled minutes to definitive trauma care
          under two strategies: nearest-hospital routing and TraumaMatch with a{" "}
          <span className="font-semibold text-slate-800 tabular-nums">{maxBypassMinutes} min</span>{" "}
          bypass cap.
        </p>
        <p className="mt-2 text-sm font-semibold leading-relaxed text-amber-900">
          These results are simulated on prototype data, not real-world outcomes.
        </p>
      </div>

      <SampleDataNotice className="mt-4" />

      {area ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 sm:text-sm">
            <MapPinned className="size-4 text-slate-500" aria-hidden="true" />
            {area.name}
            <span className="hidden text-slate-500 sm:inline">
              · {formatCoordinate(area.center)}
            </span>
          </span>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 sm:text-sm">
            <Gauge className="size-4 text-slate-500" aria-hidden="true" />
            Seed {SIMULATION_SEED}
          </span>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 sm:text-sm">
            <Clock3 className="size-4 text-slate-500" aria-hidden="true" />
            Modelled ETAs, not live traffic
          </span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-danger-border bg-danger-soft p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-danger-strong ring-1 ring-danger-border">
              <TriangleAlert className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight text-red-950">
                Simulation could not run
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-red-950 sm:text-base">
                {error} Call 108 for real ambulance guidance.
              </p>
              <Button
                type="button"
                onClick={handleRetry}
                className="mt-4 min-h-14 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Try again
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {result && dataset ? (
        <div className="mt-6 space-y-4 sm:space-y-5">
          {result.planKinds.noMatch > 0 || result.baselinePlanKinds["no-capable"] > 0 ? (
            <Alert className="rounded-2xl border-warning-border bg-warning-soft px-4 py-3 text-amber-950">
              <FlaskConical className="size-4 text-warning" aria-hidden="true" />
              <AlertTitle className="text-sm font-semibold">Some points had no capable hospital</AlertTitle>
              <AlertDescription className="text-sm text-amber-950">
                {result.planKinds.noMatch > 0
                  ? `${result.planKinds.noMatch} crash points had no capable PM-RAHAT hospital in the dataset; TraumaMatch fell back to the nearest hospital for those points. `
                  : ""}
                {result.baselinePlanKinds["no-capable"] > 0
                  ? `${result.baselinePlanKinds["no-capable"]} crash points had no hospital able to treat both injuries at all.`
                  : ""}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            <TimeSummaryCard
              title="Median time to trauma care"
              subtitle="Middle crash point: half arrive sooner, half later."
              icon={Clock3}
              traumaMatchMinutes={result.traumaMatch.medianMinutes}
              baselineMinutes={result.baseline.medianMinutes}
              minutesSaved={result.medianMinutesSaved}
              unitLabel="the median"
            />
            <TimeSummaryCard
              title="90th-percentile time to trauma care"
              subtitle="Slowest 10% of crash points arrive within this time."
              icon={Gauge}
              traumaMatchMinutes={result.traumaMatch.p90Minutes}
              baselineMinutes={result.baseline.p90Minutes}
              minutesSaved={result.p90MinutesSaved}
              unitLabel="the 90th percentile"
            />
            <OutcomesCard result={result} />
          </div>

          <SimulationChart points={result.points} />

          <section
            aria-labelledby="sim-settings-heading"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5"
          >
            <div className="flex items-start gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <SlidersHorizontal className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="sim-settings-heading"
                  className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl"
                >
                  Bypass cap for this simulation
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Change the cap to see how the comparison moves. The baseline does not use the
                  cap; TraumaMatch applies it to every crash point.
                </p>
              </div>
            </div>
            <div className="mt-4 max-w-xl">
              <BypassCapControl
                value={maxBypassMinutes}
                onChange={handleBypassChange}
                idPrefix="simulate-bypass"
              />
            </div>
          </section>

          <section
            aria-labelledby="method-heading"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-6"
          >
            <div className="flex items-start gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Info className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="method-heading"
                  className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl"
                >
                  Method and assumptions
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  What is modelled, what is compared, and what this simulation leaves out.
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">Crash points. </span>
                {SIMULATION_POINT_COUNT} points are drawn uniformly inside the {area?.name} bounding box (
                {area?.bounds.south}–{area?.bounds.north}° N, {area?.bounds.west}–{area?.bounds.east}°
                E). A fixed seed ({SIMULATION_SEED}) gives every visitor and run the same points.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">Reference injuries. </span>
                {referenceLabels}
                {demoLocationLabel ? ` (the demo scenario at ${demoLocationLabel})` : ""}. A
                hospital can treat them only if it has: {referenceRequirements}.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">Drive times. </span>
                Modelled, not live: straight-line distance × 1.4 road factor at 40 km/h. Both
                strategies use the same formula; OSRM is not called.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">Nearest-hospital routing. </span>
                Go to the nearest hospital. If it cannot treat both injuries, stabilise there and
                transfer to the fastest hospital that can (designation is not required in this
                baseline).
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">TraumaMatch. </span>
                Rank hospitals that can treat both injuries and are PM-RAHAT designated. Bypass
                the nearest hospital only when the extra drive is at most the bypass cap (
                {result.maxBypassMinutes} min); otherwise stabilise at the nearest hospital and
                transfer to the fastest capable, designated hospital.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">What is measured. </span>
                Minutes until the patient reaches a hospital able to treat both injuries. Time
                spent stabilising, assessing or handing over at the first hospital is not added,
                so stabilise-and-transfer times are lower bounds.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">Statistics. </span>
                Median and 90th percentile use linear interpolation between sorted values. A point
                counts as sooner or later when TraumaMatch differs by more than 0.000001 minutes;
                otherwise it counts as same.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="font-semibold text-slate-900">Limits. </span>
                Results are simulated on prototype data, not real-world outcomes.{" "}
                {isSampleDataset(dataset)
                  ? "Capability and PM-RAHAT designation flags are demo assumptions, not verified for clinical use. "
                  : ""}
                No live traffic, ambulance availability, road closures or hospital capacity is
                modelled. This is prototype evidence, not a prediction or a clinical claim.
              </li>
            </ul>

            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              Demo mode in the responder flow preloads the same injuries and crash location from
              the dataset, so the live recommendation and this simulation test the same clinical
              need.
            </p>
          </section>
        </div>
      ) : null}
    </section>
  );
}
