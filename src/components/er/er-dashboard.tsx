"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import {
  BellRing,
  CircleCheckBig,
  ExternalLink,
  Inbox,
  LoaderCircle,
  RefreshCw,
  Siren,
  TriangleAlert,
  Users,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import { createBroadcastChannelAlertSync } from "@/lib/alerts/broadcast-channel-sync";
import {
  applyAlertMutation,
  sortErAlerts,
  updateAlertStatus,
} from "@/lib/alerts/store";
import type {
  AlertMutation,
  AlertStatus,
  AlertSyncAdapter,
  ErAlert,
} from "@/lib/alerts/types";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SampleDataNotice } from "@/components/shared/sample-data-notice";
import { ErAlertCard } from "@/components/er/er-alert-card";
import { useNowSeconds } from "@/components/er/use-now-seconds";

interface DashboardStats {
  incoming: number;
  acknowledged: number;
  teamReady: number;
  arrived: number;
}

interface StatItem {
  key: keyof DashboardStats;
  label: string;
  icon: LucideIcon;
  iconClassName: string;
  activeTileClassName: string;
  activeValueClassName: string;
}

const STAT_ITEMS: readonly StatItem[] = [
  {
    key: "incoming",
    label: "Incoming",
    icon: Siren,
    iconClassName: "text-danger-strong",
    activeTileClassName: "border-danger-border bg-danger-soft",
    activeValueClassName: "text-danger-strong",
  },
  {
    key: "acknowledged",
    label: "Acknowledged",
    icon: BellRing,
    iconClassName: "text-amber-800",
    activeTileClassName: "border-amber-200 bg-warning-soft",
    activeValueClassName: "text-amber-900",
  },
  {
    key: "teamReady",
    label: "Team ready",
    icon: Users,
    iconClassName: "text-safe-strong",
    activeTileClassName: "border-safe-border bg-safe-soft",
    activeValueClassName: "text-safe-strong",
  },
  {
    key: "arrived",
    label: "Arrived",
    icon: CircleCheckBig,
    iconClassName: "text-slate-600",
    activeTileClassName: "border-slate-300 bg-white",
    activeValueClassName: "text-slate-950",
  },
];

const STATUS_META_LABEL: Record<AlertStatus, string> = {
  incoming: "Incoming",
  acknowledged: "Acknowledged",
  team_ready: "Team ready",
  arrived: "Arrived",
};

function summarize(alerts: readonly ErAlert[]): DashboardStats {
  const stats: DashboardStats = { incoming: 0, acknowledged: 0, teamReady: 0, arrived: 0 };
  for (const alert of alerts) {
    if (alert.status === "incoming") stats.incoming += 1;
    else if (alert.status === "acknowledged") stats.acknowledged += 1;
    else if (alert.status === "team_ready") stats.teamReady += 1;
    else stats.arrived += 1;
  }
  return stats;
}

function StatsRow({ stats }: { stats: DashboardStats }) {
  return (
    <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
      {STAT_ITEMS.map((item) => {
        const value = stats[item.key];
        const Icon = item.icon;
        const isActive = value > 0 && item.key !== "arrived";
        return (
          <div
            key={item.key}
            className={cn(
              "rounded-2xl border p-3.5 shadow-card sm:p-4",
              isActive ? item.activeTileClassName : "border-slate-200 bg-white",
            )}
          >
            <dt className="flex items-center gap-1.5 text-xs font-semibold leading-tight text-slate-700">
              <Icon className={cn("size-4 shrink-0", item.iconClassName)} aria-hidden="true" />
              {item.label}
            </dt>
            <dd
              className={cn(
                "mt-2 text-3xl font-semibold leading-none tracking-tight tabular-nums",
                isActive ? item.activeValueClassName : "text-slate-950",
              )}
            >
              {value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="mt-5">
      <span className="sr-only">Loading saved ER alerts…</span>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3" aria-hidden="true">
        <Skeleton className="h-[88px] rounded-2xl" />
        <Skeleton className="h-[88px] rounded-2xl" />
        <Skeleton className="h-[88px] rounded-2xl" />
        <Skeleton className="h-[88px] rounded-2xl" />
      </div>
      <div className="mt-6 space-y-4" aria-hidden="true">
        {["card-a", "card-b"].map((key) => (
          <div key={key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="w-full max-w-sm">
                <Skeleton className="h-3 w-28 rounded-md" />
                <Skeleton className="mt-2 h-6 w-3/4 rounded-lg" />
                <Skeleton className="mt-3 h-7 w-32 rounded-full" />
              </div>
              <Skeleton className="h-8 w-24 shrink-0 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-8 w-28 rounded-full" />
              <Skeleton className="h-8 w-32 rounded-full" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyBoard() {
  return (
    <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center shadow-card sm:mt-6 sm:p-10">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 ring-1 ring-slate-200">
        <Inbox className="size-7" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
        No incoming patients yet
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
        Keep this tab open. When a responder dispatches an alert, the patient card appears here
        instantly without refreshing.
      </p>

      <div className="mt-5 flex justify-center">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white outline-none transition-colors hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:w-auto"
        >
          Open responder in a new tab
          <ExternalLink className="size-4" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>

      <ol className="mx-auto mt-7 grid max-w-2xl gap-2.5 text-left text-sm text-slate-700 sm:grid-cols-3">
        <li className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
          <span className="font-semibold text-slate-950">1. Select injuries</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 sm:text-sm">
            Pick what you can see on the responder screen.
          </span>
        </li>
        <li className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
          <span className="font-semibold text-slate-950">2. Share the crash point</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 sm:text-sm">
            Use GPS or the scripted demo location.
          </span>
        </li>
        <li className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
          <span className="font-semibold text-slate-950">3. Dispatch to ER</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 sm:text-sm">
            The alert arrives here and stays in this browser.
          </span>
        </li>
      </ol>

      <p className="mt-5 text-xs leading-relaxed text-slate-600">
        Already dispatched an alert? It only reaches ER tabs open in the same browser.
      </p>
    </div>
  );
}

export function ErDashboard() {
  const adapterRef = useRef<AlertSyncAdapter | null>(null);
  const [alerts, setAlerts] = useState<ErAlert[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set());
  const [reloadToken, setReloadToken] = useState(0);
  const now = useNowSeconds();

  const getAdapter = useCallback((): AlertSyncAdapter => {
    if (!adapterRef.current) {
      adapterRef.current = createBroadcastChannelAlertSync();
    }
    return adapterRef.current;
  }, []);

  useEffect(() => {
    const adapter = getAdapter();
    let cancelled = false;
    const receivedDuringLoad: AlertMutation[] = [];

    const unsubscribe = adapter.subscribe((mutation) => {
      if (cancelled) return;
      receivedDuringLoad.push(mutation);
      setAlerts((current) => applyAlertMutation(current, mutation));
    });

    adapter
      .load()
      .then((snapshot) => {
        if (cancelled) return;
        let next = snapshot;
        for (const mutation of receivedDuringLoad) {
          next = applyAlertMutation(next, mutation);
        }
        setAlerts(next);
        setLoadError(null);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("Loading ER alerts failed", error);
        setLoadError(
          "Saved ER alerts could not be read. Live alerts sent from another tab will still appear here.",
        );
        setLoaded(true);
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [getAdapter, reloadToken]);

  const handleStatusChange = useCallback(
    async (alert: ErAlert, status: AlertStatus) => {
      const updated = updateAlertStatus(alert, status, Date.now());
      const mutation: AlertMutation = { type: "upsert", alert: updated };

      setUpdateError(null);
      setPendingIds((current) => new Set(current).add(alert.id));

      try {
        await getAdapter().send(mutation);
        setAlerts((current) => applyAlertMutation(current, mutation));
      } catch (error) {
        console.error("Updating ER alert status failed", error);
        setUpdateError(
          `Could not update ${alert.hospitalName} to "${STATUS_META_LABEL[status]}". Check that this browser allows local storage and BroadcastChannel, then try again.`,
        );
      } finally {
        setPendingIds((current) => {
          const next = new Set(current);
          next.delete(alert.id);
          return next;
        });
      }
    },
    [getAdapter],
  );

  const handleRetryLoad = useCallback(() => {
    setLoadError(null);
    setLoaded(false);
    setReloadToken((current) => current + 1);
  }, []);

  const sortedAlerts = useMemo(() => sortErAlerts(alerts), [alerts]);
  const stats = useMemo(() => summarize(alerts), [alerts]);

  return (
    <section
      aria-labelledby="er-heading"
      className="safe-bottom-padding mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 sm:pt-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-danger-strong sm:text-sm">
            Live ER board
          </p>
          <h1
            id="er-heading"
            className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl"
          >
            ER dashboard
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            Incoming crash patients appear here the moment a responder dispatches. Update each
            patient&apos;s status as your team prepares.
          </p>
        </div>

        <span
          className={cn(
            "inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold sm:text-sm",
            loaded
              ? "border-safe-border bg-safe-soft text-safe-strong"
              : "border-slate-200 bg-white text-slate-600",
          )}
          role="status"
        >
          {loaded ? (
            <>
              <span className="relative flex size-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-safe opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-safe" />
              </span>
              Live sync
            </>
          ) : (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Connecting…
            </>
          )}
        </span>
      </div>

      <SampleDataNotice className="mt-4" />
      <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
        <Wifi className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span>
          Demo delivery: alerts and status changes sync only between tabs in this browser using
          BroadcastChannel and local storage. Nothing is sent to a real hospital.
        </span>
      </p>

      {updateError ? (
        <Alert
          role="alert"
          className="mt-4 rounded-2xl border-danger-border bg-danger-soft px-4 py-3 text-danger-strong"
        >
          <TriangleAlert className="size-4" aria-hidden="true" />
          <AlertTitle className="text-sm font-semibold">Status not updated</AlertTitle>
          <AlertDescription className="text-sm text-danger-strong">{updateError}</AlertDescription>
        </Alert>
      ) : null}

      {!loaded ? <DashboardSkeleton /> : null}

      {loaded && loadError ? (
        <Alert
          role="alert"
          className="mt-5 rounded-2xl border-warning-border bg-warning-soft px-4 py-3 text-amber-950"
        >
          <TriangleAlert className="size-4 text-warning" aria-hidden="true" />
          <AlertTitle className="text-sm font-semibold">Could not load saved alerts</AlertTitle>
          <AlertDescription className="text-sm text-amber-950">
            <p>{loadError}</p>
            <Button
              type="button"
              variant="outline"
              onClick={handleRetryLoad}
              className="mt-3 min-h-14 rounded-xl border-amber-300 bg-white px-4 text-sm font-semibold text-amber-950 hover:bg-amber-50"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {loaded ? (
        <>
          <StatsRow stats={stats} />

          {sortedAlerts.length === 0 ? (
            <EmptyBoard />
          ) : (
            <div className="mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">
                  Patient alerts
                </h2>
                <p className="text-sm text-slate-600">
                  {sortedAlerts.length} {sortedAlerts.length === 1 ? "alert" : "alerts"} · most
                  urgent first
                </p>
              </div>
              <ul className="mt-3 space-y-4" aria-label="Patient alerts">
                <AnimatePresence initial={false}>
                  {sortedAlerts.map((alert) => (
                    <ErAlertCard
                      key={alert.id}
                      alert={alert}
                      now={now}
                      pending={pendingIds.has(alert.id)}
                      onStatusChange={handleStatusChange}
                    />
                  ))}
                </AnimatePresence>
              </ul>
              <p className="mt-5 text-center text-xs leading-relaxed text-slate-600">
                Want to see the responder view while keeping this board open?{" "}
                <Link
                  href="/"
                  className="font-semibold text-slate-700 underline decoration-slate-400 underline-offset-4 hover:text-slate-950"
                >
                  Open the responder screen
                </Link>{" "}
                in another tab.
              </p>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
