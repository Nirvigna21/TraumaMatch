"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  FlaskConical,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
} from "lucide-react";
import { INJURY_CONFIG, type InjuryId } from "@/config/injuries";
import { formatCoordinate, isWithinBounds } from "@/lib/geo";
import type { HospitalDatasetMeta } from "@/lib/types";
import type { CrashLocation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type GeoErrorCode = "denied" | "unavailable" | "timeout" | "unsupported";

interface StepLocationProps {
  selectedInjuries: InjuryId[];
  location: CrashLocation | null;
  area: HospitalDatasetMeta["area"];
  /** Scripted demo crash location from the dataset (data/hospitals.json meta.demo_scenario). */
  demoLocation: CrashLocation;
  onLocationChange: (location: CrashLocation | null) => void;
  onBack: () => void;
  onContinue: () => void;
}

const GEO_ERROR_MESSAGES: Record<GeoErrorCode, string> = {
  denied:
    "Location permission was blocked. Allow location access in your browser settings, or use the demo location to continue.",
  unavailable:
    "Your device could not determine a location. Check that location services are turned on, or use the demo location.",
  timeout:
    "Finding your location took too long. Try again, or use the demo location to continue.",
  unsupported:
    "This browser does not support location access. Use the demo location to continue.",
};

const OUTSIDE_AREA_MARGIN_KM = 30;

export function StepLocation({
  selectedInjuries,
  location,
  area,
  demoLocation,
  onLocationChange,
  onBack,
  onContinue,
}: StepLocationProps) {
  const [geoError, setGeoError] = useState<GeoErrorCode | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestRef = useRef(0);
  // No location and no error means a GPS request is in flight.
  const isLocating = location === null && geoError === null;

  useEffect(() => {
    if (location !== null) return;

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      const fallbackTimer = window.setTimeout(() => {
        if (requestRef.current !== requestId) return;
        setGeoError("unsupported");
      }, 0);
      return () => {
        window.clearTimeout(fallbackTimer);
        if (requestRef.current === requestId) requestRef.current += 1;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestRef.current !== requestId) return;
        onLocationChange({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyMeters: Number.isFinite(position.coords.accuracy)
            ? Math.round(position.coords.accuracy)
            : undefined,
          source: "gps",
        });
      },
      (error) => {
        if (requestRef.current !== requestId) return;
        if (error.code === error.PERMISSION_DENIED) setGeoError("denied");
        else if (error.code === error.TIMEOUT) setGeoError("timeout");
        else setGeoError("unavailable");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );

    return () => {
      if (requestRef.current === requestId) requestRef.current += 1;
    };
  }, [attempt, location, onLocationChange]);

  function useDemoLocation() {
    setGeoError(null);
    onLocationChange({ ...demoLocation, source: "demo" });
  }

  function tryGpsAgain() {
    setGeoError(null);
    setAttempt((current) => current + 1);
    if (location !== null) onLocationChange(null);
  }

  const isGpsLocation = location?.source === "gps";
  const isOutsideSampleArea =
    isGpsLocation && location !== null && !isWithinBounds(location, area.bounds, OUTSIDE_AREA_MARGIN_KM);
  const canContinue = location !== null && !isOutsideSampleArea;
  const injuryLabels = selectedInjuries.map((id) => INJURY_CONFIG[id].label);

  return (
    <section aria-labelledby="location-heading" className="pt-6 sm:pt-8">
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 inline-flex min-h-14 items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to injuries
      </button>

      <div className="mt-2 max-w-2xl">
        <h1
          id="location-heading"
          className="text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl"
        >
          Where is the crash?
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-600">
          We use this point only to estimate drive times to nearby hospitals.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" aria-label="Selected injuries">
        {injuryLabels.map((label) => (
          <span
            key={label}
            className="inline-flex min-h-8 items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 sm:text-sm"
          >
            {label}
          </span>
        ))}
      </div>

      <div className="mt-5">
        {isLocating && !location ? (
          <div
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe-strong">
                <LocateFixed className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-slate-950">
                    Finding your location…
                  </h2>
                  <LoaderCircle className="size-4 animate-spin text-slate-500" aria-hidden="true" />
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 sm:text-base">
                  Your browser may ask for permission. This usually takes a few seconds.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 pl-0 sm:pl-16" aria-hidden="true">
              <Skeleton className="h-4 w-2/3 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
              <Skeleton className="h-4 w-1/2 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
              <Skeleton className="h-11 w-full rounded-xl bg-slate-100 motion-safe:animate-pulse" />
            </div>

            <div className="mt-5 sm:pl-16">
              <Button
                type="button"
                variant="outline"
                onClick={useDemoLocation}
                className="min-h-14 w-full rounded-xl border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
              >
                <FlaskConical className="size-4" aria-hidden="true" />
                Use demo location
              </Button>
            </div>
          </div>
        ) : null}

        {!location && !isLocating && geoError ? (
          <div className="rounded-2xl border border-warning-border bg-warning-soft p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-warning ring-1 ring-warning-border">
                <AlertTriangle className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-amber-950">
                  Location unavailable
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-amber-950 sm:text-base">
                  {GEO_ERROR_MESSAGES[geoError]}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                onClick={useDemoLocation}
                className="min-h-14 w-full rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 sm:w-auto"
              >
                <MapPin className="size-4" aria-hidden="true" />
                Use demo location
              </Button>
              {geoError !== "unsupported" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={tryGpsAgain}
                  className="min-h-14 w-full rounded-xl border-amber-300 bg-white px-5 text-base font-semibold text-amber-950 hover:bg-amber-50 sm:w-auto"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Try GPS again
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {location ? (
          <div
            className={cn(
              "rounded-2xl border bg-white p-5 shadow-card sm:p-6",
              isOutsideSampleArea ? "border-warning-border" : "border-slate-200",
            )}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <span
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-xl",
                    isOutsideSampleArea
                      ? "bg-warning-soft text-warning ring-1 ring-warning-border"
                      : "bg-safe-soft text-safe-strong",
                  )}
                >
                  <MapPin className="size-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold tracking-tight text-slate-950">
                      {location.source === "demo"
                        ? location.label ?? "Demo crash location"
                        : "Current location"}
                    </h2>
                    <span
                      className={cn(
                        "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        location.source === "demo"
                          ? "bg-slate-100 text-slate-700"
                          : "bg-safe-soft text-safe-strong",
                      )}
                    >
                      {location.source === "demo" ? (
                        <FlaskConical className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Crosshair className="size-3.5" aria-hidden="true" />
                      )}
                      {location.source === "demo" ? "Demo location" : "GPS location"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm tabular-nums text-slate-600">
                    {formatCoordinate(location)}
                    {isGpsLocation && location.accuracyMeters !== undefined
                      ? ` · accurate to about ±${location.accuracyMeters} m`
                      : ""}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {location.source === "demo"
                      ? `Scripted crash point inside the ${area.name}.`
                      : "Using your device's location to estimate drive times."}
                  </p>
                </div>
              </div>

              {!isOutsideSampleArea ? (
                location.source === "demo" ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={tryGpsAgain}
                    className="min-h-14 w-full shrink-0 rounded-xl border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
                  >
                    <Navigation className="size-4" aria-hidden="true" />
                    Use my location
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={useDemoLocation}
                    className="min-h-14 w-full shrink-0 rounded-xl border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
                  >
                    <FlaskConical className="size-4" aria-hidden="true" />
                    Use demo location
                  </Button>
                )
              ) : null}
            </div>

            {isOutsideSampleArea ? (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-sm leading-relaxed text-amber-950">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                <p>
                  <span className="font-semibold">You are outside the pilot area.</span> This
                  prototype only contains hospitals in the {area.name}. ETAs from here would not
                  be meaningful. Use the demo location to continue.
                </p>
              </div>
            ) : (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-safe-border bg-safe-soft px-4 py-3 text-sm leading-relaxed text-safe-strong">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>
                  {location.source === "demo"
                    ? "Ready. TraumaMatch will compare hospitals using this demo crash point."
                    : "Location ready. TraumaMatch will compare hospitals using this point."}
                </p>
              </div>
            )}

            {isOutsideSampleArea ? (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  onClick={useDemoLocation}
                  className="min-h-14 w-full rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 sm:w-auto"
                >
                  <MapPin className="size-4" aria-hidden="true" />
                  Use demo location
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={tryGpsAgain}
                  className="min-h-14 w-full rounded-xl border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Try GPS again
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          className="min-h-14 w-full rounded-xl px-4 text-base font-medium text-slate-700 hover:bg-slate-200/70 hover:text-slate-950 sm:w-auto"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back
        </Button>

        <Button
          type="button"
          onClick={onContinue}
          disabled={!canContinue}
          className="min-h-14 w-full rounded-xl bg-danger-strong px-6 text-base font-semibold text-white shadow-action hover:bg-red-800 sm:w-auto sm:min-w-56"
        >
          Find trauma hospital
          <ArrowRight className="size-5" aria-hidden="true" />
        </Button>
      </div>
      {!canContinue ? (
        <p className="mt-3 text-sm text-slate-600 sm:text-right" role="status">
          {isLocating && !location
            ? "Waiting for a location. You can use the demo location instead."
            : "Choose a usable location to find a hospital."}
        </p>
      ) : null}
    </section>
  );
}
