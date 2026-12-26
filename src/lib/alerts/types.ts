import { isInjuryId, type InjuryId } from "@/config/injuries";
import type { RouteSource } from "@/lib/types";

export type AlertStatus = "incoming" | "acknowledged" | "team_ready" | "arrived";

/**
 * destination: the facility the patient is currently travelling to.
 * transfer: a capable hospital being alerted that a transfer is expected after stabilisation.
 */
export type AlertRole = "destination" | "transfer";

export type AlertMode = "direct" | "stabilize-transfer";

export interface ErAlert {
  id: string;
  /** Shared by the two alerts created for a stabilise-and-transfer incident. */
  incidentId: string;
  hospitalId: string;
  hospitalName: string;
  role: AlertRole;
  injuries: InjuryId[];
  location: {
    lat: number;
    lng: number;
    label?: string;
  };
  createdAt: number;
  /** Estimated arrival time as a Unix timestamp in milliseconds. */
  arrivalAt: number;
  /** ETA used to build arrivalAt, kept for display and debugging. */
  etaMinutes: number;
  etaSource: RouteSource;
  mode: AlertMode;
  /** The other facility involved in a stabilise-and-transfer incident, when present. */
  linkedHospitalId?: string;
  linkedHospitalName?: string;
  status: AlertStatus;
  statusUpdatedAt: number;
  /** True when the alert was created while Demo mode was on. */
  demo?: boolean;
}

export type AlertMutation =
  | { type: "upsert"; alert: ErAlert }
  | { type: "remove"; alertId: string };

export type AlertMutationListener = (mutation: AlertMutation) => void;

/**
 * Small transport boundary for ER alerts.
 *
 * Current implementation: BroadcastChannel + localStorage (same browser, no backend).
 * Future implementation: Supabase Realtime with the same three methods.
 */
export interface AlertSyncAdapter {
  /** Loads the current alert snapshot (used when an ER tab opens). */
  load(): Promise<ErAlert[]>;
  /** Persists and broadcasts one mutation. Rejects when nothing could be delivered. */
  send(mutation: AlertMutation): Promise<void>;
  /** Subscribes to mutations from other tabs/clients. Returns an unsubscribe function. */
  subscribe(listener: AlertMutationListener): () => void;
}

const ALERT_STATUSES: readonly AlertStatus[] = [
  "incoming",
  "acknowledged",
  "team_ready",
  "arrived",
];
const ALERT_ROLES: readonly AlertRole[] = ["destination", "transfer"];
const ALERT_MODES: readonly AlertMode[] = ["direct", "stabilize-transfer"];
const ROUTE_SOURCES: readonly RouteSource[] = ["osrm", "estimated"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isErAlert(value: unknown): value is ErAlert {
  if (!isRecord(value)) return false;
  const location = value.location;
  const validLocation =
    isRecord(location) &&
    typeof location.lat === "number" &&
    Number.isFinite(location.lat) &&
    typeof location.lng === "number" &&
    Number.isFinite(location.lng) &&
    (location.label === undefined || typeof location.label === "string");

  return (
    typeof value.id === "string" &&
    typeof value.incidentId === "string" &&
    typeof value.hospitalId === "string" &&
    typeof value.hospitalName === "string" &&
    ALERT_ROLES.includes(value.role as AlertRole) &&
    Array.isArray(value.injuries) &&
    value.injuries.every((id) => typeof id === "string" && isInjuryId(id)) &&
    validLocation &&
    typeof value.createdAt === "number" &&
    Number.isFinite(value.createdAt) &&
    typeof value.arrivalAt === "number" &&
    Number.isFinite(value.arrivalAt) &&
    typeof value.etaMinutes === "number" &&
    Number.isFinite(value.etaMinutes) &&
    ROUTE_SOURCES.includes(value.etaSource as RouteSource) &&
    ALERT_MODES.includes(value.mode as AlertMode) &&
    (value.linkedHospitalId === undefined || typeof value.linkedHospitalId === "string") &&
    (value.linkedHospitalName === undefined || typeof value.linkedHospitalName === "string") &&
    ALERT_STATUSES.includes(value.status as AlertStatus) &&
    typeof value.statusUpdatedAt === "number" &&
    Number.isFinite(value.statusUpdatedAt) &&
    (value.demo === undefined || typeof value.demo === "boolean")
  );
}

export function isAlertMutation(value: unknown): value is AlertMutation {
  if (!isRecord(value)) return false;
  if (value.type === "upsert") return isErAlert(value.alert);
  if (value.type === "remove") return typeof value.alertId === "string";
  return false;
}
