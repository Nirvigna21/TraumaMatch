import {
  INJURY_CONFIG,
  type InjuryId,
} from "@/config/injuries";
import {
  checkCapabilities,
  getCombinedRequirement,
  type CapabilityCheck,
} from "@/lib/capabilities";
import type { Hospital, RouteResult } from "@/lib/types";

export interface HospitalRoute {
  hospital: Hospital;
  route: RouteResult;
}

export type DirectReasonCode =
  | "nearest-is-best"
  | "nearest-capable-not-designated"
  | "nearest-incapable-bypass";

export type RecommendationReasonCode =
  | DirectReasonCode
  | "bypass-exceeds-cap"
  | "no-designated-match";

interface RecommendationBase {
  injuries: InjuryId[];
  nearest: HospitalRoute;
  nearestCapability: CapabilityCheck;
  /** The nearest hospital that can treat the selected injuries, even if it is not PM-RAHAT designated. */
  nearestCapable: HospitalRoute | null;
  maxBypassMinutes: number;
}

export interface DirectRecommendation extends RecommendationBase {
  kind: "direct";
  destination: HospitalRoute;
  fastestCapableDesignated: HospitalRoute;
  /** Extra drive time over the nearest hospital; always >= 0. */
  extraMinutes: number;
  reasonCode: DirectReasonCode;
}

export interface TransferRecommendation extends RecommendationBase {
  kind: "stabilize-transfer";
  /** Immediate destination for stabilisation. */
  destination: HospitalRoute;
  transferTarget: HospitalRoute;
  /** The fastest capable + designated hospital, which is beyond the bypass limit. */
  directCandidate: HospitalRoute;
  extraMinutes: number;
  reasonCode: "bypass-exceeds-cap";
}

export interface NoMatchRecommendation extends RecommendationBase {
  kind: "no-match";
  fastestCapableDesignated: null;
  reasonCode: "no-designated-match";
}

export type Recommendation =
  | DirectRecommendation
  | TransferRecommendation
  | NoMatchRecommendation;

const FLOAT_EPSILON = 1e-9;

function compareHospitalRoutes(a: HospitalRoute, b: HospitalRoute): number {
  const etaDifference = a.route.etaMinutes - b.route.etaMinutes;
  if (Math.abs(etaDifference) > FLOAT_EPSILON) return etaDifference;
  return a.hospital.id.localeCompare(b.hospital.id);
}

export function sortHospitalRoutes(routes: readonly HospitalRoute[]): HospitalRoute[] {
  return [...routes].sort(compareHospitalRoutes);
}

/**
 * Pure recommendation logic.
 *
 * 1. Nearest = the hospital with the lowest ETA among all hospitals.
 * 2. Candidates = hospitals that meet every selected injury's capability requirements
 *    AND are PM-RAHAT designated, ranked by ETA.
 * 3. If the fastest candidate's extra drive over the nearest hospital is <= the bypass
 *    limit, recommend it directly. Otherwise recommend stabilising at the nearest hospital
 *    and alerting the candidate for transfer.
 */
export function recommend(
  hospitalRoutes: readonly HospitalRoute[],
  injuryIds: readonly InjuryId[],
  maxBypassMinutes: number,
): Recommendation {
  if (hospitalRoutes.length === 0) {
    throw new Error("At least one hospital route is required.");
  }
  if (injuryIds.length === 0) {
    throw new Error("At least one injury must be selected.");
  }

  const requirement = getCombinedRequirement(injuryIds);
  if (!requirement) {
    throw new Error("Could not derive capability requirements for the selected injuries.");
  }

  const sorted = sortHospitalRoutes(hospitalRoutes);
  const nearest = sorted[0];
  const nearestCapability = checkCapabilities(nearest.hospital, requirement);
  const nearestCapable = sorted.find((candidate) => checkCapabilities(candidate.hospital, requirement).capable) ?? null;

  const capableDesignated = sorted.filter(
    (candidate) =>
      candidate.hospital.pm_rahat_designated &&
      checkCapabilities(candidate.hospital, requirement).capable,
  );

  const cap = Number.isFinite(maxBypassMinutes) ? Math.max(0, maxBypassMinutes) : 0;
  const injuries = [...injuryIds];

  if (capableDesignated.length === 0) {
    return {
      kind: "no-match",
      injuries,
      nearest,
      nearestCapability,
      nearestCapable,
      maxBypassMinutes: cap,
      fastestCapableDesignated: null,
      reasonCode: "no-designated-match",
    };
  }

  const candidate = capableDesignated[0];
  const extraMinutes = Math.max(0, candidate.route.etaMinutes - nearest.route.etaMinutes);

  if (extraMinutes <= cap + FLOAT_EPSILON) {
    let reasonCode: DirectReasonCode;
    if (candidate.hospital.id === nearest.hospital.id) {
      reasonCode = "nearest-is-best";
    } else if (nearestCapability.capable) {
      reasonCode = "nearest-capable-not-designated";
    } else {
      reasonCode = "nearest-incapable-bypass";
    }

    return {
      kind: "direct",
      injuries,
      nearest,
      nearestCapability,
      nearestCapable,
      maxBypassMinutes: cap,
      destination: candidate,
      fastestCapableDesignated: candidate,
      extraMinutes,
      reasonCode,
    };
  }

  return {
    kind: "stabilize-transfer",
    injuries,
    nearest,
    nearestCapability,
    nearestCapable,
    maxBypassMinutes: cap,
    destination: nearest,
    transferTarget: candidate,
    directCandidate: candidate,
    extraMinutes,
    reasonCode: "bypass-exceeds-cap",
  };
}

export function getSelectedInjuryLabels(injuryIds: readonly InjuryId[]): string[] {
  return injuryIds.map((id) => INJURY_CONFIG[id].label);
}
