import type { InjuryId } from "@/config/injuries";
import { getRoute, getRoutesFromOrigin } from "@/lib/routing";
import {
  recommend,
  type HospitalRoute,
  type Recommendation,
} from "@/lib/recommendation";
import type { CrashLocation, Hospital, RouteResult } from "@/lib/types";

export interface ResponseEvaluation {
  origin: CrashLocation;
  injuries: InjuryId[];
  hospitalRoutes: HospitalRoute[];
  recommendation: Recommendation;
  transferLeg: RouteResult | null;
  /** True when any ETA or route line shown for the recommended plan came from the fallback model. */
  fallbackUsed: boolean;
  maxBypassMinutes: number;
}

export interface EvaluateResponseInput {
  origin: CrashLocation;
  injuries: readonly InjuryId[];
  hospitals: readonly Hospital[];
  maxBypassMinutes: number;
  /** Retry flag: skip cached OSRM responses. */
  bypassCache?: boolean;
}

function planUsesFallback(
  recommendation: Recommendation,
  transferLeg: RouteResult | null,
): boolean {
  if (recommendation.kind === "direct") {
    return (
      recommendation.nearest.route.source === "estimated" ||
      recommendation.destination.route.source === "estimated"
    );
  }
  if (recommendation.kind === "stabilize-transfer") {
    return (
      recommendation.nearest.route.source === "estimated" ||
      recommendation.transferTarget.route.source === "estimated" ||
      transferLeg === null ||
      transferLeg.source === "estimated"
    );
  }
  return recommendation.nearest.route.source === "estimated";
}

/**
 * Fetches routes to every hospital (OSRM first, per-leg fallback), runs the
 * capability + bypass decision, and fetches the transfer leg when needed.
 */
export async function evaluateResponse({
  origin,
  injuries,
  hospitals,
  maxBypassMinutes,
  bypassCache = false,
}: EvaluateResponseInput): Promise<ResponseEvaluation> {
  if (hospitals.length === 0) {
    throw new Error("No hospitals are available in the dataset.");
  }
  if (injuries.length === 0) {
    throw new Error("Select at least one injury.");
  }

  const routes = await getRoutesFromOrigin(
    origin,
    hospitals.map((hospital) => ({ lat: hospital.lat, lng: hospital.lng })),
    { bypassCache },
  );

  const hospitalRoutes: HospitalRoute[] = hospitals.map((hospital, index) => ({
    hospital,
    route: routes[index],
  }));

  const recommendation = recommend(hospitalRoutes, injuries, maxBypassMinutes);

  let transferLeg: RouteResult | null = null;
  if (recommendation.kind === "stabilize-transfer") {
    transferLeg = await getRoute(
      {
        lat: recommendation.nearest.hospital.lat,
        lng: recommendation.nearest.hospital.lng,
      },
      {
        lat: recommendation.transferTarget.hospital.lat,
        lng: recommendation.transferTarget.hospital.lng,
      },
      { bypassCache },
    );
  }

  return {
    origin,
    injuries: [...injuries],
    hospitalRoutes,
    recommendation,
    transferLeg,
    fallbackUsed: planUsesFallback(recommendation, transferLeg),
    maxBypassMinutes,
  };
}
