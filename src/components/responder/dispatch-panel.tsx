"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  LoaderCircle,
  RefreshCw,
  Siren,
  TriangleAlert,
} from "lucide-react";
import { buildIncidentAlerts, type BuiltIncidentAlerts } from "@/lib/alerts/build-incident-alerts";
import { createBroadcastChannelAlertSync } from "@/lib/alerts/broadcast-channel-sync";
import { formatClockTime } from "@/lib/alerts/countdown";
import type { AlertSyncAdapter, ErAlert } from "@/lib/alerts/types";
import type { Recommendation } from "@/lib/recommendation";
import type { CrashLocation, RouteResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type DispatchPhase = "idle" | "sending" | "sent" | "error";

type DispatchableRecommendation = Exclude<Recommendation, { kind: "no-match" }>;

interface DispatchPanelProps {
  recommendation: DispatchableRecommendation;
  origin: CrashLocation;
  transferLeg: RouteResult | null;
  demo?: boolean;
}

function statusLabel(alert: ErAlert): string {
  if (alert.status === "arrived") return "Patient arrived";
  if (alert.status === "team_ready") return "Team ready";
  if (alert.status === "acknowledged") return "ER acknowledged";
  return alert.role === "transfer" ? "Alerted — transfer expected" : "Incoming";
}

export function DispatchPanel({
  recommendation,
  origin,
  transferLeg,
  demo,
}: DispatchPanelProps) {
  const [phase, setPhase] = useState<DispatchPhase>("idle");
  const [prepared, setPrepared] = useState<BuiltIncidentAlerts | null>(null);
  const [liveAlerts, setLiveAlerts] = useState<ErAlert[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const adapterRef = useRef<AlertSyncAdapter | null>(null);

  const getAdapter = useCallback((): AlertSyncAdapter => {
    if (!adapterRef.current) {
      adapterRef.current = createBroadcastChannelAlertSync();
    }
    return adapterRef.current;
  }, []);

  useEffect(() => {
    const adapter = getAdapter();
    return adapter.subscribe((mutation) => {
      if (mutation.type !== "upsert") return;
      setLiveAlerts((current) =>
        current.some((alert) => alert.id === mutation.alert.id)
          ? current.map((alert) => (alert.id === mutation.alert.id ? mutation.alert : alert))
          : current,
      );
    });
  }, [getAdapter]);

  const isTransfer = recommendation.kind === "stabilize-transfer";
  const primaryName = recommendation.destination.hospital.name;
  const transferName = isTransfer ? recommendation.transferTarget.hospital.name : null;

  const helperCopy = isTransfer
    ? `Sends alerts to ${primaryName} ER to stabilise and ${transferName} ER for transfer.`
    : `Sends the injury summary, crash location and ETA to ${primaryName} ER.`;

  async function handleDispatch() {
    if (phase === "sending" || phase === "sent") return;

    const adapter = getAdapter();
    const built =
      prepared ??
      buildIncidentAlerts({
        recommendation,
        location: origin,
        transferLeg,
        demo,
      });

    if (!prepared) setPrepared(built);
    setErrorMessage(null);
    setPhase("sending");

    try {
      for (const alert of built.alerts) {
        await adapter.send({ type: "upsert", alert });
      }
      setLiveAlerts(built.alerts);
      setPhase("sent");
    } catch (error) {
      console.error("Dispatching alert failed", error);
      setErrorMessage(
        "The alert could not be delivered. Check that this browser allows local storage and BroadcastChannel, then try again.",
      );
      setPhase("error");
    }
  }

  if (phase === "sent") {
    const sentAt = liveAlerts[0]?.createdAt ?? prepared?.alerts[0]?.createdAt ?? null;
    return (
      <section
        aria-label="Dispatch confirmation"
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-safe-border bg-safe-soft p-5 shadow-safe sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-safe text-white">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-safe-strong">
              {isTransfer ? "Both ERs alerted" : "ER alerted"}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-safe-strong">
              {isTransfer
                ? "The nearest ER has been asked to prepare for stabilisation. The transfer hospital has been alerted to expect the patient."
                : "The ER has been notified with the injury summary, crash location and estimated arrival time."}
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2" aria-label="Alert status">
          {liveAlerts.map((alert) => (
            <li
              key={alert.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-safe-border bg-white/80 px-3.5 py-3 text-sm"
            >
              <span className="font-medium text-slate-900">{alert.hospitalName} ER</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-safe-strong">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    alert.status === "arrived"
                      ? "bg-slate-400"
                      : alert.status === "incoming"
                        ? "bg-danger motion-safe:animate-pulse"
                        : "bg-safe",
                  )}
                  aria-hidden="true"
                />
                {statusLabel(alert)}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-xs leading-relaxed text-slate-600">
          {sentAt !== null ? `Sent at ${formatClockTime(sentAt)}. ` : ""}
          {demo ? "Marked as a demo alert. " : ""}
          Demo delivery: alerts reach only ER tabs open in this browser. This is not a real
          hospital notification.
        </p>
      </section>
    );
  }

  return (
    <div>
      {phase === "error" && errorMessage ? (
        <Alert className="mb-3 rounded-2xl border-danger-border bg-danger-soft px-4 py-3 text-danger-strong">
          <TriangleAlert className="size-4" aria-hidden="true" />
          <AlertTitle className="text-sm font-semibold">Alert not sent</AlertTitle>
          <AlertDescription className="text-sm text-danger-strong">{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {demo ? (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
          <FlaskConical className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
          <span>
            <span className="font-semibold text-slate-800">Demo mode.</span> Alerts sent from this
            scenario are marked as demo alerts on the ER dashboard.
          </span>
        </p>
      ) : null}

      <Button
        type="button"
        onClick={handleDispatch}
        disabled={phase === "sending"}
        className={cn(
          "h-16 min-h-16 w-full rounded-2xl px-6 text-base font-semibold text-white shadow-action transition-colors sm:text-lg",
          phase === "error"
            ? "bg-slate-900 hover:bg-slate-800"
            : "bg-danger-strong hover:bg-red-800",
        )}
      >
        {phase === "sending" ? (
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        ) : phase === "error" ? (
          <RefreshCw className="size-5" aria-hidden="true" />
        ) : (
          <Siren className="size-5" aria-hidden="true" />
        )}
        {phase === "sending"
          ? "Sending alert…"
          : phase === "error"
            ? "Try dispatch again"
            : "Dispatch to ER"}
      </Button>
      <p className="mt-2.5 text-center text-xs leading-relaxed text-slate-600 sm:text-sm">
        {helperCopy}
      </p>
    </div>
  );
}
