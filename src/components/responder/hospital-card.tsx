"use client";

import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  PhoneCall,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { INJURY_CONFIG, type InjuryId } from "@/config/injuries";
import { getAvailableCapabilityLabels } from "@/lib/capabilities";
import {
  formatDeltaMinutes,
  formatDistanceKm,
  formatEtaMinutes,
} from "@/lib/geo";
import type {
  DirectRecommendation,
  NoMatchRecommendation,
  TransferRecommendation,
} from "@/lib/recommendation";
import type { RecommendationCopy } from "@/lib/recommendation-copy";
import type { Hospital, RouteResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AnimatedEtaNumber } from "@/components/responder/animated-eta";

type CardTone = "safe" | "slate";

function injurySummary(recommendation: { injuries: readonly InjuryId[] }): string {
  return recommendation.injuries.map((id) => INJURY_CONFIG[id].label).join(" + ");
}

function routeSourceNote(route: RouteResult): string {
  return route.source === "osrm"
    ? "ETA from OSRM road routing. Typical traffic only; not a live traffic prediction."
    : "ETA modelled from straight-line distance × 1.4 at 40 km/h because live road routing was unavailable.";
}

export function PmRahatBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-safe-border bg-safe-soft px-3 py-1 text-xs font-semibold text-safe-strong sm:text-sm",
        className,
      )}
    >
      <ShieldCheck className="size-4" aria-hidden="true" />
      PM-RAHAT designated
    </span>
  );
}

export function DesignationUnverifiedLabel({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:text-xs",
        className,
      )}
    >
      <ShieldAlert className="size-3.5 shrink-0 text-slate-500" aria-hidden="true" />
      designation unverified
    </span>
  );
}

function CapabilityChips({ hospital, tone }: { hospital: Hospital; tone: CardTone }) {
  const labels = getAvailableCapabilityLabels(hospital);
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
        Hospital capabilities
      </p>
      <ul className="mt-2 flex flex-wrap gap-2" aria-label="Hospital capabilities">
        {labels.map((label) => (
          <li
            key={label}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:text-sm",
              tone === "safe"
                ? "border-safe-border bg-safe-soft text-safe-strong"
                : "border-slate-200 bg-slate-50 text-slate-700",
            )}
          >
            <Check className="size-3.5" strokeWidth={2.75} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MetricsGrid({
  route,
  tone,
  etaLabel,
}: {
  route: RouteResult;
  tone: CardTone;
  etaLabel: string;
}) {
  const isSafe = tone === "safe";

  return (
    <div className="grid grid-cols-2 gap-3">
      <div
        className={cn(
          "rounded-2xl border px-4 py-4",
          isSafe ? "border-safe-border bg-safe-soft" : "border-slate-200 bg-slate-50",
        )}
      >
        <p
          className={cn(
            "text-[11px] font-semibold uppercase tracking-[0.12em]",
            isSafe ? "text-safe-strong/80" : "text-slate-500",
          )}
        >
          {etaLabel}
        </p>
        <p
          className={cn(
            "mt-1.5 flex items-baseline gap-1.5",
            isSafe ? "text-safe-strong" : "text-slate-950",
          )}
        >
          <span className="text-4xl font-semibold leading-none tracking-tight sm:text-[2.75rem]">
            <AnimatedEtaNumber minutes={route.etaMinutes} />
          </span>
          <span className="text-sm font-semibold sm:text-base">min</span>
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          Distance
        </p>
        <p className="mt-1.5 text-3xl font-semibold leading-none tracking-tight text-slate-950 tabular-nums sm:text-4xl">
          {formatDistanceKm(route.distanceKm)}
        </p>
        <p className="mt-2 text-xs text-slate-600">from crash site</p>
      </div>
    </div>
  );
}

export function DirectHospitalCard({
  recommendation,
  copy,
}: {
  recommendation: DirectRecommendation;
  copy: RecommendationCopy;
}) {
  const hospital = recommendation.destination.hospital;
  const route = recommendation.destination.route;

  return (
    <section
      aria-labelledby="recommended-hospital-heading"
      className="rounded-2xl border border-safe-border bg-white p-5 shadow-safe sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-safe px-3 py-1 text-xs font-semibold text-white sm:text-sm">
          <BadgeCheck className="size-4" aria-hidden="true" />
          {copy.kindLabel}
        </span>
        {hospital.pm_rahat_designated ? <PmRahatBadge /> : null}
        {!hospital.designation_verified ? <DesignationUnverifiedLabel /> : null}
      </div>

      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
        Recommended hospital
      </p>
      <h2
        id="recommended-hospital-heading"
        className="mt-1 text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-[1.75rem]"
      >
        {hospital.name}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
        Can treat {injurySummary(recommendation)} and is PM-RAHAT designated for cashless care.
      </p>

      <div className="mt-5">
        <MetricsGrid route={route} tone="safe" etaLabel="Estimated ETA" />
      </div>

      <div className="mt-5">
        <CapabilityChips hospital={hospital} tone="safe" />
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">{routeSourceNote(route)}</p>
    </section>
  );
}

export function TransferPlanCards({
  recommendation,
  transferLeg,
}: {
  recommendation: TransferRecommendation;
  transferLeg: RouteResult | null;
}) {
  const nearest = recommendation.nearest;
  const target = recommendation.transferTarget;
  const delta = formatDeltaMinutes(recommendation.extraMinutes);
  const nearestCapability = recommendation.nearestCapability;

  return (
    <section aria-labelledby="transfer-plan-heading" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-warning-border bg-warning-soft px-3 py-1 text-xs font-semibold text-amber-950 sm:text-sm">
          <RouteIcon className="size-4" aria-hidden="true" />
          Stabilise, then transfer
        </span>
        <h2 id="transfer-plan-heading" className="sr-only">
          Recommended plan: stabilise at the nearest hospital and transfer to a capable hospital
        </h2>
      </div>

      <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-warning-border bg-warning-soft px-3 py-1 text-xs font-semibold text-amber-950 sm:text-sm">
            1 · Go now to stabilise
          </span>
          {nearest.hospital.pm_rahat_designated ? <PmRahatBadge /> : null}
          {!nearest.hospital.designation_verified ? <DesignationUnverifiedLabel /> : null}
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
          Immediate destination
        </p>
        <h3 className="mt-1 text-xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-2xl">
          {nearest.hospital.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
          {nearestCapability.capable
            ? "This hospital can treat these injuries but is not PM-RAHAT designated. Under the bypass limit, go here first and transfer for cashless definitive care."
            : "The closest hospital for initial stabilisation while the transfer hospital prepares to receive the patient."}
        </p>

        <div className="mt-5">
          <MetricsGrid route={nearest.route} tone="slate" etaLabel="ETA to stabilise" />
        </div>

        <div className="mt-5">
          <CapabilityChips hospital={nearest.hospital} tone="slate" />
        </div>

        {!nearestCapability.capable ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-3 text-sm leading-relaxed text-amber-950">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              <span className="font-semibold">Cannot treat on its own.</span> Missing{" "}
              {nearestCapability.missing.join(", ")}.
            </span>
          </p>
        ) : null}

        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          {routeSourceNote(nearest.route)}
        </p>
      </div>

      <div className="rounded-2xl border border-safe-border bg-white p-5 shadow-safe sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-safe px-3 py-1 text-xs font-semibold text-white sm:text-sm">
            2 · Alert for transfer
          </span>
          <PmRahatBadge />
          {!target.hospital.designation_verified ? <DesignationUnverifiedLabel /> : null}
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
          Transfer destination
        </p>
        <h3 className="mt-1 text-xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-2xl">
          {target.hospital.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
          Can treat {injurySummary(recommendation)} and is PM-RAHAT designated. This ER will be
          alerted to expect a transfer after stabilisation.
        </p>

        <div className="mt-5">
          <MetricsGrid route={target.route} tone="safe" etaLabel="Direct ETA from crash" />
        </div>

        <div className="mt-5">
          <CapabilityChips hospital={target.hospital} tone="safe" />
        </div>

        <div className="mt-4 rounded-xl border border-safe-border bg-safe-soft px-3.5 py-3 text-sm leading-relaxed text-safe-strong">
          <span className="flex items-start gap-2">
            <ArrowRight className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-semibold">Transfer leg from {nearest.hospital.name}:</span>{" "}
              {transferLeg ? formatEtaMinutes(transferLeg.etaMinutes) : "unavailable"} after
              stabilisation, plus time for assessment and handover. Direct drive is {delta} over
              the nearest hospital, beyond the {recommendation.maxBypassMinutes}-min bypass limit.
            </span>
          </span>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          {routeSourceNote(target.route)}
        </p>
      </div>
    </section>
  );
}

export function NoMatchCard({ recommendation }: { recommendation: NoMatchRecommendation }) {
  return (
    <section
      aria-labelledby="no-match-heading"
      className="rounded-2xl border border-warning-border bg-warning-soft p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-warning ring-1 ring-warning-border">
          <TriangleAlert className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="no-match-heading"
            className="text-2xl font-semibold leading-tight tracking-tight text-amber-950"
          >
            No capable PM-RAHAT hospital found
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-amber-950 sm:text-base">
            No hospital in this dataset can treat {injurySummary(recommendation)} and is
            PM-RAHAT designated. Call 108 and go to the nearest hospital.
          </p>
          <div className="mt-4 rounded-xl border border-warning-border bg-white px-4 py-3 text-sm text-amber-950">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              Nearest hospital: {recommendation.nearest.hospital.name}
              {!recommendation.nearest.hospital.designation_verified ? (
                <DesignationUnverifiedLabel />
              ) : null}
            </p>
            <p className="mt-1">
              {formatEtaMinutes(recommendation.nearest.route.etaMinutes)} away.{" "}
              {recommendation.nearestCapability.capable
                ? "It can treat these injuries, but it is not PM-RAHAT designated."
                : `Missing ${recommendation.nearestCapability.missing.join(", ")}.`}
            </p>
          </div>
          <a
            href="tel:108"
            className="mt-4 inline-flex min-h-14 items-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white outline-none transition-colors hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <PhoneCall className="size-4" aria-hidden="true" />
            Call 108
          </a>
        </div>
      </div>
    </section>
  );
}
