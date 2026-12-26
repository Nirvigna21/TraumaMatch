"use client";

import {
  ArrowLeft,
  ClipboardList,
  FlaskConical,
  Lightbulb,
  Pencil,
  PhoneCall,
  RefreshCw,
  Route as RouteIcon,
  TriangleAlert,
} from "lucide-react";
import { INJURY_CONFIG, type InjuryId } from "@/config/injuries";
import { formatCoordinate } from "@/lib/geo";
import type { ResponseEvaluation } from "@/lib/evaluate-response";
import { buildRecommendationCopy } from "@/lib/recommendation-copy";
import type { CrashLocation, DemoScenario, RouteResult } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RouteMap, type MapPlace } from "@/components/map/route-map";
import { ComparisonStrip } from "@/components/responder/comparison-strip";
import { DispatchPanel } from "@/components/responder/dispatch-panel";
import {
  DirectHospitalCard,
  NoMatchCard,
  TransferPlanCards,
} from "@/components/responder/hospital-card";

export type ResultStatus = "loading" | "success" | "error";

interface StepResultProps {
  origin: CrashLocation;
  injuries: InjuryId[];
  evaluation: ResponseEvaluation | null;
  status: ResultStatus;
  errorMessage: string | null;
  /** True when the result comes from Demo mode; dispatched alerts carry a demo flag. */
  demo: boolean;
  /** Scripted scenario from the dataset, used for the demo note. */
  demoScenario: DemoScenario;
  onBack: () => void;
  onEditInjuries: () => void;
  onRetry: () => void;
}

function originLabel(origin: CrashLocation): string {
  if (origin.label) return origin.label;
  return origin.source === "demo" ? "Demo crash location" : "Your location";
}

function ResultSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="mt-5 space-y-4 sm:space-y-5">
      <span className="sr-only">Comparing hospitals and estimating drive times…</span>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8 w-44 rounded-full" />
          <Skeleton className="h-8 w-40 rounded-full" />
        </div>
        <Skeleton className="mt-6 h-3.5 w-32 rounded-md" />
        <Skeleton className="mt-3 h-8 w-3/4 rounded-lg" />
        <Skeleton className="mt-3 h-4 w-full rounded-md" />
        <Skeleton className="mt-2 h-4 w-2/3 rounded-md" />
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {["w-24", "w-16", "w-20", "w-28"].map((width) => (
            <Skeleton key={width} className={`h-8 ${width} rounded-full`} />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
        <Skeleton className="h-5 w-40 rounded-md" />
        <Skeleton className="mt-1.5 h-4 w-2/3 rounded-md" />
        <Skeleton className="mt-4 h-72 w-full rounded-2xl sm:h-96" />
      </div>

      <Skeleton className="h-16 w-full rounded-2xl" />

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
      </div>
    </div>
  );
}

function MapLegend({
  kind,
  nearestIsShownSeparately,
}: {
  kind: "direct" | "stabilize-transfer" | "no-match";
  nearestIsShownSeparately: boolean;
}) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600 sm:text-sm">
      <li className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-full border-2 border-white bg-danger ring-1 ring-slate-300" aria-hidden="true" />
        Crash site
      </li>
      {kind !== "no-match" ? (
        <li className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-white bg-safe ring-1 ring-slate-300" aria-hidden="true" />
          {kind === "stabilize-transfer" ? "Go here first" : "Recommended hospital"}
        </li>
      ) : null}
      {nearestIsShownSeparately ? (
        <li className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-white bg-amber-600 ring-1 ring-slate-300" aria-hidden="true" />
          Nearest hospital
        </li>
      ) : null}
      {kind === "stabilize-transfer" ? (
        <li className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-safe bg-white" aria-hidden="true" />
          Transfer hospital
        </li>
      ) : null}
    </ul>
  );
}

function fallbackBannerText(): string {
  return "Live road routing was unavailable for at least one leg. The affected ETA and route line are modelled from straight-line distance × 1.4 at 40 km/h.";
}

export function StepResult({
  origin,
  injuries,
  evaluation,
  status,
  errorMessage,
  demo,
  demoScenario,
  onBack,
  onEditInjuries,
  onRetry,
}: StepResultProps) {
  const locationText = origin.label ?? originLabel(origin);
  const coordinates = formatCoordinate(origin);

  return (
    <section aria-labelledby="result-heading" className="pt-5 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 inline-flex min-h-14 items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Change location
        </button>
        <button
          type="button"
          onClick={onEditInjuries}
          className="inline-flex min-h-14 items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          <Pencil className="size-4" aria-hidden="true" />
          Edit injuries
        </button>
      </div>

      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-danger-strong sm:text-sm">
          TraumaMatch result
        </p>
        <h1
          id="result-heading"
          className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl"
        >
          {status === "loading" ? "Finding the right hospital…" : "Your hospital match"}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Assessment summary">
          {injuries.map((injuryId) => (
            <span
              key={injuryId}
              className="inline-flex min-h-8 items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 sm:text-sm"
            >
              {INJURY_CONFIG[injuryId].label}
            </span>
          ))}
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 sm:text-sm">
            {locationText}
            <span className="hidden text-slate-500 sm:inline">· {coordinates}</span>
          </span>
          {demo ? (
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 sm:text-sm">
              <FlaskConical className="size-3.5" aria-hidden="true" />
              Demo scenario
            </span>
          ) : null}
        </div>
      </div>

      {status === "loading" ? <ResultSkeleton /> : null}

      {status === "error" ? (
        <div className="mt-6 rounded-2xl border border-danger-border bg-danger-soft p-5 sm:p-6" role="alert">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-danger-strong ring-1 ring-danger-border">
              <TriangleAlert className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight text-red-950">
                Could not compare hospitals
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-red-950 sm:text-base">
                {errorMessage ??
                  "Something went wrong while estimating drive times. Try again, or call 108 for ambulance guidance."}
              </p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  onClick={onRetry}
                  className="min-h-14 w-full rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 sm:w-auto"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Try again
                </Button>
                <a
                  href="tel:108"
                  className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-danger-border bg-white px-5 text-base font-semibold text-danger-strong outline-none transition-colors hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 sm:w-auto"
                >
                  <PhoneCall className="size-4" aria-hidden="true" />
                  Call 108
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {status === "success" && evaluation ? (
        <ResultContent
          origin={origin}
          evaluation={evaluation}
          demo={demo}
          demoScenario={demoScenario}
          onRetry={onRetry}
        />
      ) : null}
    </section>
  );
}

function ResultContent({
  origin,
  evaluation,
  demo,
  demoScenario,
  onRetry,
}: {
  origin: CrashLocation;
  evaluation: ResponseEvaluation;
  demo: boolean;
  demoScenario: DemoScenario;
  onRetry: () => void;
}) {
  const { recommendation, transferLeg } = evaluation;
  const copy = buildRecommendationCopy(recommendation);

  const originPlace: MapPlace = {
    lat: origin.lat,
    lng: origin.lng,
    label: originLabel(origin),
  };
  const nearestPlace: MapPlace = {
    lat: recommendation.nearest.hospital.lat,
    lng: recommendation.nearest.hospital.lng,
    label: recommendation.nearest.hospital.name,
  };

  let destinationPlace: MapPlace | null = null;
  let nearestNotChosen: MapPlace | null = null;
  let transferTargetPlace: MapPlace | null = null;
  let route: RouteResult | null = null;

  if (recommendation.kind === "direct") {
    destinationPlace = {
      lat: recommendation.destination.hospital.lat,
      lng: recommendation.destination.hospital.lng,
      label: recommendation.destination.hospital.name,
    };
    route = recommendation.destination.route;
    if (recommendation.nearest.hospital.id !== recommendation.destination.hospital.id) {
      nearestNotChosen = nearestPlace;
    }
  } else if (recommendation.kind === "stabilize-transfer") {
    destinationPlace = nearestPlace;
    route = recommendation.nearest.route;
    transferTargetPlace = {
      lat: recommendation.transferTarget.hospital.lat,
      lng: recommendation.transferTarget.hospital.lng,
      label: recommendation.transferTarget.hospital.name,
    };
  } else {
    nearestNotChosen = nearestPlace;
    route = recommendation.nearest.route;
  }

  const mapHeading =
    recommendation.kind === "stabilize-transfer"
      ? "Route to stabilise, then transfer"
      : recommendation.kind === "no-match"
        ? "Nearest hospital"
        : "Route to the recommended hospital";

  const mapDescription =
    recommendation.kind === "stabilize-transfer"
      ? "The map shows the immediate drive from the crash site to the nearest hospital, plus the later transfer leg to the capable PM-RAHAT hospital."
      : recommendation.kind === "no-match"
        ? "No capable PM-RAHAT hospital was found. The map shows the nearest hospital for reference."
        : "The map shows the drive from the crash site to the hospital TraumaMatch recommends.";

  const legSources = [
    ...(route ? [route.source] : []),
    ...(recommendation.kind === "stabilize-transfer" && transferLeg ? [transferLeg.source] : []),
  ];
  const estimatedLegCount = legSources.filter((source) => source === "estimated").length;
  const routeSourceLabel =
    estimatedLegCount === 0
      ? "OSRM road route"
      : estimatedLegCount === legSources.length
        ? "Modelled route"
        : "Partly modelled route";

  return (
    <div className="mt-5 space-y-4 sm:space-y-5">
      {evaluation.fallbackUsed ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-warning-border bg-warning-soft p-4 text-sm leading-relaxed text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex items-start gap-2.5">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
            <p>
              <span className="font-semibold">Using modelled estimates.</span> {fallbackBannerText()}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            className="min-h-14 w-full shrink-0 rounded-xl border-amber-300 bg-white px-4 text-sm font-semibold text-amber-950 hover:bg-amber-50 sm:w-auto"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Retry road routing
          </Button>
        </div>
      ) : null}

      {recommendation.kind === "direct" ? (
        <DirectHospitalCard recommendation={recommendation} copy={copy} />
      ) : null}

      {recommendation.kind === "stabilize-transfer" ? (
        <TransferPlanCards recommendation={recommendation} transferLeg={transferLeg} />
      ) : null}

      {recommendation.kind === "no-match" ? (
        <NoMatchCard recommendation={recommendation} />
      ) : null}

      <section
        aria-labelledby="route-map-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              id="route-map-heading"
              className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-950"
            >
              <RouteIcon className="size-5 text-safe" aria-hidden="true" />
              {mapHeading}
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">{mapDescription}</p>
          </div>
          <span className="inline-flex min-h-7 shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {routeSourceLabel}
          </span>
        </div>

        <div className="mt-4 h-72 sm:h-96">
          <RouteMap
            origin={originPlace}
            destination={destinationPlace}
            nearestNotChosen={nearestNotChosen}
            transferTarget={transferTargetPlace}
            route={route}
            transferLeg={recommendation.kind === "stabilize-transfer" ? transferLeg : null}
            ariaLabel={`Map: ${mapHeading.toLowerCase()} from ${originPlace.label}`}
          />
        </div>
        <MapLegend
          kind={recommendation.kind}
          nearestIsShownSeparately={nearestNotChosen !== null}
        />
      </section>

      {recommendation.kind !== "no-match" ? (
        <section aria-label="Alert the ER" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
          <DispatchPanel
            recommendation={recommendation}
            origin={origin}
            transferLeg={transferLeg}
            demo={demo}
          />
        </section>
      ) : null}

      <ComparisonStrip recommendation={recommendation} copy={copy} />

      <section
        aria-labelledby="reason-heading"
        className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <Lightbulb className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="reason-heading" className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg">
            Why this choice
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700 sm:text-base">{copy.reason}</p>
          <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            <span className="font-semibold text-slate-700">
              Bypass limit: {recommendation.maxBypassMinutes} min.
            </span>{" "}
            Illustrative assumption: TraumaMatch recommends driving past the nearest hospital only
            when the extra drive to a capable, PM-RAHAT hospital is no more than{" "}
            {recommendation.maxBypassMinutes} minutes.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="police-reminder-heading"
        className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe-strong">
          <ClipboardList className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2
            id="police-reminder-heading"
            className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg"
          >
            Inform police within 24 hours
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base">
            For a road crash injury, inform the police as soon as the patient is safe. A police
            report is usually needed for insurance and legal formalities. TraumaMatch does not
            file this report for you.
          </p>
        </div>
      </section>

      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-4 text-xs leading-relaxed text-slate-600 sm:px-5 sm:text-sm">
        <span className="font-semibold text-slate-700">Scripted demo scenario:</span>{" "}
        {demoScenario.injuryIds.map((id) => INJURY_CONFIG[id].label).join(" + ")} at{" "}
        {demoScenario.location.label ?? "the scripted crash point"}. Turn on Demo mode above to
        preload it with no live GPS.
      </div>
    </div>
  );
}
