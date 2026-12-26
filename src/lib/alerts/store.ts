import { isErAlert, type AlertMutation, type ErAlert, type AlertStatus } from "@/lib/alerts/types";

export const ALERT_CHANNEL_NAME = "traumamatch.er-alerts.v1";
export const ALERT_STORAGE_KEY = "traumamatch.er-alerts.v1";

const MAX_STORED_ALERTS = 80;

/** Applies a mutation to an alert list without mutating the input. */
export function applyAlertMutation(alerts: readonly ErAlert[], mutation: AlertMutation): ErAlert[] {
  if (mutation.type === "remove") {
    return alerts.filter((alert) => alert.id !== mutation.alertId);
  }

  const index = alerts.findIndex((alert) => alert.id === mutation.alert.id);
  let next: ErAlert[];
  if (index === -1) {
    next = [...alerts, mutation.alert];
  } else {
    next = alerts.map((alert, i) => (i === index ? mutation.alert : alert));
  }

  if (next.length > MAX_STORED_ALERTS) {
    // Drop the oldest arrived alerts first, then the oldest alerts overall.
    const sorted = [...next].sort((a, b) => {
      const aArrived = a.status === "arrived" ? 0 : 1;
      const bArrived = b.status === "arrived" ? 0 : 1;
      if (aArrived !== bArrived) return aArrived - bArrived;
      return a.createdAt - b.createdAt;
    });
    next = sorted.slice(next.length - MAX_STORED_ALERTS);
  }

  return next;
}

export function readAlertSnapshot(): ErAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ALERT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isErAlert);
  } catch {
    return [];
  }
}

/** Returns false when localStorage is unavailable or the write fails. */
export function writeAlertSnapshot(alerts: readonly ErAlert[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(alerts));
    return true;
  } catch {
    return false;
  }
}

export function updateAlertStatus(
  alert: ErAlert,
  status: AlertStatus,
  now = Date.now(),
): ErAlert {
  return { ...alert, status, statusUpdatedAt: now };
}

/** Status priority for dashboard sorting: live patients before completed ones. */
export function alertStatusRank(status: AlertStatus): number {
  if (status === "incoming") return 0;
  if (status === "acknowledged") return 1;
  if (status === "team_ready") return 2;
  return 3;
}

/**
 * ER dashboard order: unacknowledged incoming alerts first, then acknowledged, then
 * team-ready, then arrived. Within a status group, the soonest arrival is first
 * (arrived alerts are newest-first).
 */
export function sortErAlerts(alerts: readonly ErAlert[]): ErAlert[] {
  return [...alerts].sort((a, b) => {
    const rankDifference = alertStatusRank(a.status) - alertStatusRank(b.status);
    if (rankDifference !== 0) return rankDifference;

    if (a.status === "arrived" && b.status === "arrived") {
      return b.statusUpdatedAt - a.statusUpdatedAt || a.id.localeCompare(b.id);
    }

    return a.arrivalAt - b.arrivalAt || a.id.localeCompare(b.id);
  });
}
