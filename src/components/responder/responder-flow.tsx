"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FlaskConical, PhoneCall, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { DEFAULT_MAX_BYPASS_MINUTES } from "@/config/app";
import { INJURY_CONFIG, type InjuryId } from "@/config/injuries";
import { evaluateResponse, type ResponseEvaluation } from "@/lib/evaluate-response";
import { getDemoScenario, getHospitalDataset } from "@/lib/hospitals";
import { cn } from "@/lib/utils";
import {
  REDUCED_MOTION_TRANSITION,
  STEP_SPRING,
  STEP_VARIANTS,
} from "@/lib/motion";
import type { CrashLocation, HospitalDataset } from "@/lib/types";
import { SampleDataNotice } from "@/components/shared/sample-data-notice";
import { StepInjuries } from "@/components/responder/step-injuries";
import { StepLocation } from "@/components/responder/step-location";
import { StepProgress } from "@/components/responder/step-progress";
import { StepResult, type ResultStatus } from "@/components/responder/step-result";
import { SettingsDrawer } from "@/components/responder/settings-drawer";

type Step = 1 | 2 | 3;

interface EvaluationRequest {
  origin: CrashLocation;
  injuries: InjuryId[];
  maxBypassMinutes: number;
  bypassCache: boolean;
  /** True when the inputs came from Demo mode, so dispatched alerts are marked as demo alerts. */
  demo: boolean;
}

type DatasetState =
  | { dataset: HospitalDataset; error: null }
  | { dataset: null; error: string };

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

export function ResponderFlow() {
  const prefersReducedMotion = useReducedMotion();
  const datasetState = useMemo(() => loadDataset(), []);
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState(1);
  const [selectedInjuries, setSelectedInjuries] = useState<InjuryId[]>([]);
  const [location, setLocation] = useState<CrashLocation | null>(null);
  const [maxBypassMinutes, setMaxBypassMinutes] = useState(DEFAULT_MAX_BYPASS_MINUTES);
  const [demoMode, setDemoMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [request, setRequest] = useState<EvaluationRequest | null>(null);
  const [resultStatus, setResultStatus] = useState<ResultStatus>("loading");
  const [evaluation, setEvaluation] = useState<ResponseEvaluation | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const dataset = datasetState.dataset;
  const demoScenario = useMemo(() => (dataset ? getDemoScenario(dataset) : null), [dataset]);
  const demoSummary = demoScenario
    ? `${demoScenario.injuryIds
        .map((injuryId) => INJURY_CONFIG[injuryId].label)
        .join(" + ")} at ${demoScenario.location.label ?? "the scripted crash point"}`
    : "";

  useEffect(() => {
    if (!request || !dataset) return;

    let cancelled = false;

    evaluateResponse({
      origin: request.origin,
      injuries: request.injuries,
      hospitals: dataset.hospitals,
      maxBypassMinutes: request.maxBypassMinutes,
      bypassCache: request.bypassCache,
    })
      .then((result) => {
        if (cancelled) return;
        setEvaluation(result);
        setResultStatus("success");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("Hospital evaluation failed", error);
        setEvaluation(null);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Something went wrong while estimating drive times.",
        );
        setResultStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [dataset, request]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }, [step, prefersReducedMotion]);

  const goToStep = useCallback((nextStep: Step, nextDirection: number) => {
    setDirection(nextDirection);
    setStep(nextStep);
  }, []);

  const handleContinueFromInjuries = useCallback(() => {
    if (selectedInjuries.length === 0) return;
    goToStep(2, 1);
  }, [goToStep, selectedInjuries.length]);

  const handleBackToInjuries = useCallback(() => {
    goToStep(1, -1);
  }, [goToStep]);

  // Manually changing inputs leaves Demo mode, so alerts are only flagged as demo while the
  // scripted scenario is untouched.
  const handleLocationChange = useCallback((nextLocation: CrashLocation | null) => {
    setLocation(nextLocation);
    setDemoMode(false);
  }, []);

  const handleInjuriesChange = useCallback((nextInjuries: InjuryId[]) => {
    setSelectedInjuries(nextInjuries);
    setDemoMode(false);
  }, []);

  const handleEvaluate = useCallback(() => {
    if (!location || selectedInjuries.length === 0) return;
    setEvaluation(null);
    setErrorMessage(null);
    setResultStatus("loading");
    setRequest({
      origin: location,
      injuries: [...selectedInjuries],
      maxBypassMinutes,
      bypassCache: false,
      demo: demoMode,
    });
    goToStep(3, 1);
  }, [demoMode, goToStep, location, maxBypassMinutes, selectedInjuries]);

  const handleDemoModeChange = useCallback(
    (next: boolean) => {
      if (next) {
        if (!dataset) return;
        const scenario = getDemoScenario(dataset);
        setDemoMode(true);
        setSelectedInjuries(scenario.injuryIds);
        setLocation(scenario.location);
        setEvaluation(null);
        setErrorMessage(null);
        setResultStatus("loading");
        setRequest({
          origin: scenario.location,
          injuries: [...scenario.injuryIds],
          maxBypassMinutes,
          bypassCache: false,
          demo: true,
        });
        goToStep(3, 1);
        return;
      }
      setDemoMode(false);
      setSelectedInjuries([]);
      setLocation(null);
      setRequest(null);
      setEvaluation(null);
      setErrorMessage(null);
      goToStep(1, -1);
    },
    [dataset, goToStep, maxBypassMinutes],
  );

  const handleMaxBypassChange = useCallback(
    (next: number) => {
      setMaxBypassMinutes(next);
      if (!request || request.maxBypassMinutes === next) return;
      setEvaluation(null);
      setErrorMessage(null);
      setResultStatus("loading");
      setRequest({ ...request, maxBypassMinutes: next, bypassCache: false });
    },
    [request],
  );

  const handleRetryEvaluation = useCallback(() => {
    setEvaluation(null);
    setErrorMessage(null);
    setResultStatus("loading");
    setRequest((current) => (current ? { ...current, bypassCache: true } : current));
  }, []);

  const handleBackToLocation = useCallback(() => {
    goToStep(2, -1);
  }, [goToStep]);

  const handleEditInjuries = useCallback(() => {
    goToStep(1, -1);
  }, [goToStep]);

  return (
    <div className="safe-bottom-padding mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6 sm:pt-6">
      <StepProgress current={step} />
      <p className="sr-only" role="status">
        Step {step} of 3:{" "}
        {step === 1
          ? "Select the visible injuries"
          : step === 2
            ? "Confirm the crash location"
            : "Hospital recommendation"}
      </p>

      {!datasetState.error ? (
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div
            className={cn(
              "flex items-center justify-between gap-3 py-1 pl-4 pr-1.5 transition-colors",
              demoMode && "bg-safe-soft/60",
            )}
          >
            <div className="min-w-0 py-1.5">
              <p
                id="demo-mode-label"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 sm:text-sm"
              >
                <FlaskConical
                  className={cn("size-4 shrink-0", demoMode ? "text-safe-strong" : "text-slate-500")}
                  aria-hidden="true"
                />
                Demo mode
                {demoMode ? (
                  <span className="inline-flex items-center rounded-full bg-safe px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                    On
                  </span>
                ) : null}
              </p>
              <p
                id="demo-mode-help"
                className="mt-0.5 text-[11px] leading-snug text-slate-600 sm:text-xs"
              >
                {demoMode && demoSummary
                  ? `Preloaded: ${demoSummary}`
                  : "Preload the scripted injuries and crash location."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={demoMode}
              aria-labelledby="demo-mode-label"
              aria-describedby="demo-mode-help"
              onClick={() => handleDemoModeChange(!demoMode)}
              className="flex h-14 w-16 shrink-0 items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              <span
                className={cn(
                  "flex h-8 w-14 items-center rounded-full border-2 p-0.5 transition-colors duration-200",
                  demoMode
                    ? "justify-end border-safe bg-safe"
                    : "justify-start border-slate-300 bg-slate-200",
                )}
                aria-hidden="true"
              >
                <span className="block size-6 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 py-1 pl-4 pr-1.5">
            <p className="text-xs leading-snug text-slate-600 sm:text-sm">
              Bypass cap:{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {maxBypassMinutes} min
              </span>
              <span className="block text-[11px] text-slate-500 sm:inline sm:text-xs">
                {" "}
                · illustrative assumption
              </span>
            </p>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              className="inline-flex min-h-14 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-700 outline-none transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Settings
            </button>
          </div>
        </div>
      ) : null}

      <SettingsDrawer
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        maxBypassMinutes={maxBypassMinutes}
        onMaxBypassMinutesChange={handleMaxBypassChange}
      />

      {datasetState.error ? (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-danger-border bg-danger-soft p-5 sm:p-6"
        >
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-danger-strong ring-1 ring-danger-border">
              <TriangleAlert className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-red-950 sm:text-2xl">
                Hospital data could not be loaded
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-red-950 sm:text-base">
                TraumaMatch cannot compare hospitals because its hospital data file is invalid.
                Call 108 for ambulance guidance.
              </p>
              <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-danger-border bg-white/80 p-3 font-mono text-xs leading-relaxed text-red-900">
                {datasetState.error}
              </pre>
              <a
                href="tel:108"
                className="mt-4 inline-flex min-h-14 items-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white outline-none transition-colors hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              >
                <PhoneCall className="size-4" aria-hidden="true" />
                Call 108
              </a>
            </div>
          </div>
        </div>
      ) : (
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={step}
            custom={direction}
            variants={STEP_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={prefersReducedMotion ? REDUCED_MOTION_TRANSITION : STEP_SPRING}
          >
            {step === 1 ? (
              <>
                <StepInjuries
                  selected={selectedInjuries}
                  onChange={handleInjuriesChange}
                  onContinue={handleContinueFromInjuries}
                />
                <SampleDataNotice className="mt-6" />
              </>
            ) : null}

            {step === 2 && dataset && demoScenario ? (
              <>
                <StepLocation
                  selectedInjuries={selectedInjuries}
                  location={location}
                  area={dataset.meta.area}
                  demoLocation={demoScenario.location}
                  onLocationChange={handleLocationChange}
                  onBack={handleBackToInjuries}
                  onContinue={handleEvaluate}
                />
                <SampleDataNotice className="mt-6" />
              </>
            ) : null}

            {step === 3 && location && demoScenario ? (
              <StepResult
                origin={location}
                injuries={selectedInjuries}
                evaluation={evaluation}
                status={resultStatus}
                errorMessage={errorMessage}
                demo={request?.demo ?? false}
                demoScenario={demoScenario}
                onBack={handleBackToLocation}
                onEditInjuries={handleEditInjuries}
                onRetry={handleRetryEvaluation}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
