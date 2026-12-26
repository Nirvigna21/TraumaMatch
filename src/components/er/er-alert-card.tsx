"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftRight,
  BellRing,
  CheckCheck,
  CircleCheckBig,
  Clock3,
  FlaskConical,
  MapPin,
  Route as RouteIcon,
  ShieldAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { INJURY_CONFIG } from "@/config/injuries";
import { formatClockTime, getArrivalCountdown } from "@/lib/alerts/countdown";
import type { AlertStatus, ErAlert } from "@/lib/alerts/types";
import { formatCoordinate, formatEtaMinutes } from "@/lib/geo";
import { REDUCED_MOTION_TRANSITION, STEP_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { INJURY_ICONS } from "@/components/responder/injury-icons";

interface ErAlertCardProps {
  alert: ErAlert;
  now: number;
  pending: boolean;
  onStatusChange: (alert: ErAlert, status: AlertStatus) => void;
}

interface StatusMeta {
  label: string;
  icon: LucideIcon;
  badgeClassName: string;
}

const STATUS_META: Record<AlertStatus, StatusMeta> = {
  incoming: {
    label: "Incoming",
    icon: ShieldAlert,
    badgeClassName: "incoming-badge-pulse border-transparent bg-danger-strong text-white",
  },
  acknowledged: {
    label: "Acknowledged",
    icon: BellRing,
    badgeClassName: "border-amber-300 bg-warning-soft text-amber-900",
  },
  team_ready: {
    label: "Team ready",
    icon: Users,
    badgeClassName: "border-safe-border bg-safe-soft text-safe-strong",
  },
  arrived: {
    label: "Arrived",
    icon: CircleCheckBig,
    badgeClassName: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

interface StatusAction {
  value: Exclude<AlertStatus, "incoming">;
  label: string;
  icon: LucideIcon;
  activeClassName: string;
}

const STATUS_ACTIONS: readonly StatusAction[] = [
  {
    value: "acknowledged",
    label: "Acknowledged",
    icon: CheckCheck,
    activeClassName: "border-warning bg-warning text-white",
  },
  {
    value: "team_ready",
    label: "Team ready",
    icon: Users,
    activeClassName: "border-safe bg-safe text-white",
  },
  {
    value: "arrived",
    label: "Arrived",
    icon: CircleCheckBig,
    activeClassName: "border-slate-900 bg-slate-900 text-white",
  },
];

function StatusBadge({ status }: { status: AlertStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:text-sm",
        meta.badgeClassName,
      )}
    >
      {status === "incoming" ? (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-white" />
        </span>
      ) : (
        <Icon className="size-4" aria-hidden="true" />
      )}
      {meta.label}
    </span>
  );
}

function ArrivalBlock({ alert, now }: { alert: ErAlert; now: number }) {
  if (alert.status === "arrived") {
    return (
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Patient arrived
        </p>
        <p className="mt-1.5 text-3xl font-semibold leading-none tracking-tight text-slate-950 tabular-nums sm:text-4xl">
          {formatClockTime(alert.statusUpdatedAt)}
        </p>
        <p className="mt-2 text-xs text-slate-600">Marked arrived at the ER</p>
      </div>
    );
  }

  const countdown = getArrivalCountdown(alert.arrivalAt, now);
  const isOverdue = countdown.phase === "overdue";
  const isDue = countdown.phase === "due";
  const isLongCountdown = countdown.remainingMs >= 3_600_000;
  const helperText = isOverdue
    ? "past estimated arrival"
    : isDue
      ? "arrival due now"
      : isLongCountdown
        ? "until estimated arrival"
        : "min : sec until arrival";

  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        ETA countdown
      </p>
      <p
        className={cn(
          "mt-1.5 text-4xl font-semibold leading-none tracking-tight tabular-nums sm:text-5xl",
          isOverdue ? "text-amber-800" : "text-slate-950",
        )}
      >
        <span aria-hidden="true">{countdown.label}</span>
        <span className="sr-only">{countdown.spokenLabel}</span>
      </p>
      <p className="mt-2 text-xs text-slate-600" aria-hidden="true">
        {helperText}
      </p>
    </div>
  );
}

function RoleChip({ alert }: { alert: ErAlert }) {
  if (alert.mode === "stabilize-transfer" && alert.role === "transfer") {
    return (
      <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-safe-border bg-safe-soft px-2.5 py-0.5 text-xs font-semibold text-safe-strong">
        <ArrowLeftRight className="size-3.5" aria-hidden="true" />
        Transfer expected
      </span>
    );
  }

  if (alert.mode === "stabilize-transfer") {
    return (
      <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-warning-border bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-amber-950">
        <ShieldAlert className="size-3.5" aria-hidden="true" />
        Stabilise now
      </span>
    );
  }

  return (
    <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
      <RouteIcon className="size-3.5" aria-hidden="true" />
      Direct arrival
    </span>
  );
}

export function ErAlertCard({ alert, now, pending, onStatusChange }: ErAlertCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const isArrived = alert.status === "arrived";
  const locationText = alert.location.label ?? formatCoordinate(alert.location);
  const etaSourceLabel =
    alert.etaSource === "osrm" ? "OSRM road ETA" : "Modelled ETA (not live traffic)";

  return (
    <motion.li
      layout="position"
      initial={prefersReducedMotion ? false : { opacity: 0, y: -14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
      transition={prefersReducedMotion ? REDUCED_MOTION_TRANSITION : STEP_SPRING}
      aria-busy={pending || undefined}
      className={cn(
        "rounded-2xl border bg-white p-4 shadow-card sm:p-5",
        alert.status === "incoming" && "border-danger-border",
        alert.status === "acknowledged" && "border-amber-200",
        alert.status === "team_ready" && "border-safe-border",
        isArrived && "border-slate-200 bg-slate-50/80 shadow-none",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Emergency department
          </p>
          <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight text-slate-950 sm:text-xl">
            {alert.hospitalName}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RoleChip alert={alert} />
            {alert.demo ? (
              <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                <FlaskConical className="size-3.5" aria-hidden="true" />
                Demo alert
              </span>
            ) : null}
            {pending ? (
              <span className="inline-flex min-h-7 items-center gap-1.5 text-xs font-medium text-slate-600">
                Saving…
              </span>
            ) : null}
          </div>
        </div>
        <StatusBadge status={alert.status} />
      </div>

      <div
        className={cn(
          "mt-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3 rounded-2xl border px-4 py-4",
          isArrived ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50",
        )}
      >
        <ArrivalBlock alert={alert} now={now} />
        <div className="sm:text-right">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:justify-end">
            <Clock3 className="size-3.5" aria-hidden="true" />
            Est. arrival
          </p>
          <p className="mt-1.5 text-lg font-semibold leading-none tracking-tight text-slate-900 tabular-nums">
            {formatClockTime(alert.arrivalAt)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">
            {formatEtaMinutes(alert.etaMinutes)} at dispatch · {etaSourceLabel}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Injuries to prepare for
        </p>
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Reported injuries">
          {alert.injuries.map((injuryId) => {
            const config = INJURY_CONFIG[injuryId];
            const Icon = INJURY_ICONS[injuryId];
            return (
              <li
                key={injuryId}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:text-sm",
                  isArrived
                    ? "border-slate-200 bg-white text-slate-700"
                    : "border-danger-border bg-danger-soft text-red-950",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {config.label}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-slate-600">
        <MapPin className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span>{locationText}</span>
      </p>

      {alert.mode === "stabilize-transfer" && alert.role === "destination" ? (
        <div className="mt-4 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-3 text-sm leading-relaxed text-amber-950">
          <span className="font-semibold">Stabilise, then transfer.</span>{" "}
          {alert.linkedHospitalName
            ? `${alert.linkedHospitalName} is expecting this patient after stabilisation.`
            : "A capable hospital is expecting this patient after stabilisation."}
        </div>
      ) : null}

      {alert.mode === "stabilize-transfer" && alert.role === "transfer" ? (
        <div className="mt-4 rounded-xl border border-safe-border bg-safe-soft px-3.5 py-3 text-sm leading-relaxed text-safe-strong">
          <span className="font-semibold">Transfer expected.</span>{" "}
          {alert.linkedHospitalName
            ? `The patient is stabilised at ${alert.linkedHospitalName} first.`
            : "The patient is stabilised at the nearest hospital first."}{" "}
          The countdown is the earliest arrival time and does not include assessment or handover time.
        </div>
      ) : null}

      <div
        role="group"
        aria-label={`Update status for ${alert.hospitalName}`}
        className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-4"
      >
        {STATUS_ACTIONS.map((action) => {
          const isActive = alert.status === action.value;
          const Icon = action.icon;
          return (
            <button
              key={action.value}
              type="button"
              aria-pressed={isActive}
              disabled={pending || isActive}
              onClick={() => onStatusChange(alert, action.value)}
              className={cn(
                "inline-flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-semibold leading-tight outline-none transition-colors sm:flex-row sm:gap-2 sm:px-3 sm:text-sm",
                "focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2",
                isActive
                  ? cn("cursor-default", action.activeClassName)
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100",
                pending && !isActive && "opacity-60",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>
    </motion.li>
  );
}
