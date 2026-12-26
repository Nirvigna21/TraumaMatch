import { fallbackRoute } from "@/lib/geo";
import type { Recommendation } from "@/lib/recommendation";
import type { AlertMode, ErAlert } from "@/lib/alerts/types";
import type { CrashLocation, RouteResult, RouteSource } from "@/lib/types";

export interface BuiltIncidentAlerts {
  incidentId: string;
  alerts: ErAlert[];
}

export interface BuildIncidentAlertsInput {
  recommendation: Recommendation;
  location: CrashLocation;
  transferLeg: RouteResult | null;
  now?: number;
  demo?: boolean;
  makeId?: () => string;
}

function defaultMakeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function combinedSource(a: RouteSource, b: RouteSource): RouteSource {
  return a === "osrm" && b === "osrm" ? "osrm" : "estimated";
}

/**
 * Builds the alert(s) for a dispatch decision.
 *
 * - Direct: one "destination" alert for the capable + designated hospital.
 * - Stabilise and transfer: two alerts sharing an incidentId. The nearest hospital gets a
 *   destination alert, and the capable designated hospital gets a "transfer" alert whose
 *   earliest arrival time is crash -> nearest -> transfer hospital.
 */
export function buildIncidentAlerts({
  recommendation,
  location,
  transferLeg,
  now = Date.now(),
  demo,
  makeId = defaultMakeId,
}: BuildIncidentAlertsInput): BuiltIncidentAlerts {
  if (recommendation.kind === "no-match") {
    throw new Error("Cannot dispatch an incident without a capable PM-RAHAT match.");
  }

  const incidentId = makeId();
  const alertLocation = {
    lat: location.lat,
    lng: location.lng,
    ...(location.label ? { label: location.label } : {}),
  };
  const demoFlag = demo ? { demo: true } : {};

  if (recommendation.kind === "direct") {
    const destination = recommendation.destination;
    const mode: AlertMode = "direct";

    return {
      incidentId,
      alerts: [
        {
          id: makeId(),
          incidentId,
          hospitalId: destination.hospital.id,
          hospitalName: destination.hospital.name,
          role: "destination",
          injuries: [...recommendation.injuries],
          location: alertLocation,
          createdAt: now,
          arrivalAt: now + destination.route.etaMinutes * 60_000,
          etaMinutes: destination.route.etaMinutes,
          etaSource: destination.route.source,
          mode,
          status: "incoming",
          statusUpdatedAt: now,
          ...demoFlag,
        },
      ],
    };
  }

  const nearest = recommendation.nearest;
  const transfer = recommendation.transferTarget;
  const mode: AlertMode = "stabilize-transfer";
  const leg =
    transferLeg ??
    fallbackRoute(
      { lat: nearest.hospital.lat, lng: nearest.hospital.lng },
      { lat: transfer.hospital.lat, lng: transfer.hospital.lng },
    );
  const transferEtaMinutes = nearest.route.etaMinutes + leg.etaMinutes;

  return {
    incidentId,
    alerts: [
      {
        id: makeId(),
        incidentId,
        hospitalId: nearest.hospital.id,
        hospitalName: nearest.hospital.name,
        role: "destination",
        injuries: [...recommendation.injuries],
        location: alertLocation,
        createdAt: now,
        arrivalAt: now + nearest.route.etaMinutes * 60_000,
        etaMinutes: nearest.route.etaMinutes,
        etaSource: nearest.route.source,
        mode,
        linkedHospitalId: transfer.hospital.id,
        linkedHospitalName: transfer.hospital.name,
        status: "incoming",
        statusUpdatedAt: now,
        ...demoFlag,
      },
      {
        id: makeId(),
        incidentId,
        hospitalId: transfer.hospital.id,
        hospitalName: transfer.hospital.name,
        role: "transfer",
        injuries: [...recommendation.injuries],
        location: alertLocation,
        createdAt: now,
        arrivalAt: now + transferEtaMinutes * 60_000,
        etaMinutes: transferEtaMinutes,
        etaSource: combinedSource(nearest.route.source, leg.source),
        mode,
        linkedHospitalId: nearest.hospital.id,
        linkedHospitalName: nearest.hospital.name,
        status: "incoming",
        statusUpdatedAt: now,
        ...demoFlag,
      },
    ],
  };
}
