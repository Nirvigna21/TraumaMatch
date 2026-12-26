"use client";

import {
  CheckCircle2,
  CircleAlert,
  Info,
  Route as RouteIcon,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { formatDistanceKm, formatEtaMinutes } from "@/lib/geo";
import type { Recommendation } from "@/lib/recommendation";
import type { RecommendationCopy } from "@/lib/recommendation-copy";
import { cn } from "@/lib/utils";
import { DesignationUnverifiedLabel } from "@/components/responder/hospital-card";

interface ComparisonStripProps {
  recommendation: Recommendation;
  copy: RecommendationCopy;
}

export function ComparisonStrip({ recommendation, copy }: ComparisonStripProps) {
  const nearest = recommendation.nearest;

  const rightName =
    recommendation.kind === "direct"
      ? recommendation.destination.hospital.name
      : recommendation.kind === "stabilize-transfer"
        ? recommendation.transferTarget.hospital.name
        : null;
  const rightRoute =
    recommendation.kind === "direct"
      ? recommendation.destination.route
      : recommendation.kind === "stabilize-transfer"
        ? recommendation.directCandidate.route
        : null;

  const rightIsDirect = recommendation.kind === "direct";
  const rightIsTransfer = recommendation.kind === "stabilize-transfer";
  const rightHospital =
    recommendation.kind === "direct"
      ? recommendation.destination.hospital
      : recommendation.kind === "stabilize-transfer"
        ? recommendation.transferTarget.hospital
        : null;

  return (
    <section
      aria-label="Nearest hospital compared with TraumaMatch"
      className="relative grid gap-3 sm:grid-cols-2 sm:gap-4"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
          <CircleAlert className="size-4" aria-hidden="true" />
          Nearest hospital
        </p>
        <p className="mt-2 text-base font-semibold leading-snug tracking-tight text-slate-950">
          {nearest.hospital.name}
        </p>
        {!nearest.hospital.designation_verified ? (
          <DesignationUnverifiedLabel className="mt-1.5" />
        ) : null}
        <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-3xl font-semibold leading-none tracking-tight text-slate-950 tabular-nums">
            {formatEtaMinutes(nearest.route.etaMinutes)}
          </span>
          <span className="text-sm text-slate-600">
            {formatDistanceKm(nearest.route.distanceKm)} from crash
          </span>
        </p>
        <div
          className={cn(
            "mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm leading-snug",
            recommendation.nearestCapability.capable
              ? "border-slate-200 bg-slate-50 text-slate-700"
              : "border-danger-border bg-danger-soft text-danger-strong",
          )}
        >
          {recommendation.nearestCapability.capable ? (
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <p className="font-medium">{copy.nearestVerdict}</p>
        </div>
      </div>

      <div
        className={cn(
          "rounded-2xl border p-4 shadow-card sm:p-5",
          rightIsDirect
            ? "border-safe-border bg-safe-soft"
            : "border-warning-border bg-warning-soft",
        )}
      >
        <p
          className={cn(
            "flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em]",
            rightIsDirect ? "text-safe-strong" : "text-amber-800",
          )}
        >
          <RouteIcon className="size-4" aria-hidden="true" />
          TraumaMatch
        </p>
        <p
          className={cn(
            "mt-2 text-base font-semibold leading-snug tracking-tight",
            rightIsDirect ? "text-slate-950" : "text-amber-950",
          )}
        >
          {rightName ?? "No capable + designated match"}
        </p>
        {rightHospital && !rightHospital.designation_verified ? (
          <DesignationUnverifiedLabel className="mt-1.5" />
        ) : null}
        {rightRoute ? (
          <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span
              className={cn(
                "text-3xl font-semibold leading-none tracking-tight tabular-nums",
                rightIsDirect ? "text-safe-strong" : "text-amber-950",
              )}
            >
              {formatEtaMinutes(rightRoute.etaMinutes)}
            </span>
            <span
              className={cn(
                "text-sm",
                rightIsDirect ? "text-safe-strong/85" : "text-amber-950/80",
              )}
            >
              {formatDistanceKm(rightRoute.distanceKm)} from crash
              {rightIsTransfer ? " · direct drive" : ""}
            </span>
          </p>
        ) : null}
        <div
          className={cn(
            "mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm leading-snug",
            rightIsDirect
              ? "border-safe-border bg-white/70 text-safe-strong"
              : "border-warning-border bg-white/70 text-amber-950",
          )}
        >
          {rightIsDirect ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          )}
          <p className="font-medium">{copy.traumaMatchVerdict}</p>
        </div>
      </div>

      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 z-10 hidden size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-500 shadow-sm sm:flex"
      >
        vs
      </span>
    </section>
  );
}
