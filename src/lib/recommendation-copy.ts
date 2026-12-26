import { formatDeltaMinutes, formatEtaMinutes } from "@/lib/geo";
import type { Recommendation, RecommendationReasonCode } from "@/lib/recommendation";

export interface RecommendationCopy {
  kindLabel: string;
  nearestVerdict: string;
  traumaMatchVerdict: string;
  reason: string;
}

function nearestVerdictFor(recommendation: Recommendation): string {
  if (recommendation.kind === "direct" && recommendation.reasonCode === "nearest-is-best") {
    return "Can treat these injuries and is PM-RAHAT designated";
  }
  if (!recommendation.nearestCapability.capable) {
    return `Cannot treat this — missing ${recommendation.nearestCapability.missing.join(", ")}`;
  }
  return "Can treat these injuries, but is not PM-RAHAT designated";
}

function buildReason(
  recommendation: Recommendation,
  reasonCode: RecommendationReasonCode,
  nearestName: string,
  nearestEta: string,
  destinationName: string,
  destinationEta: string,
  delta: string,
): string {
  switch (reasonCode) {
    case "nearest-is-best":
      return `${nearestName} is the nearest hospital, can treat these injuries, and is PM-RAHAT designated. No bypass is needed.`;
    case "nearest-capable-not-designated":
      return `The nearest hospital, ${nearestName}, can treat these injuries but is not PM-RAHAT designated. ${destinationName} is ${delta} farther and offers cashless care under PM-RAHAT.`;
    case "nearest-incapable-bypass":
      return `${nearestName} is ${nearestEta} away but cannot treat this (missing ${recommendation.nearestCapability.missing.join(", ")}). ${destinationName} can treat these injuries and is PM-RAHAT designated, adding ${delta}.`;
    case "bypass-exceeds-cap": {
      const destinationEtaValue =
        recommendation.kind === "stabilize-transfer"
          ? formatEtaMinutes(recommendation.directCandidate.route.etaMinutes)
          : destinationEta;
      return `The fastest capable PM-RAHAT hospital, ${destinationName}, is ${destinationEtaValue} away — ${delta} farther than ${nearestName} (${nearestEta}). That exceeds the ${recommendation.maxBypassMinutes}-min bypass limit, so go to ${nearestName} to stabilise and alert ${destinationName} for transfer.`;
    }
    case "no-designated-match":
      return "No hospital in this dataset is both capable of treating these injuries and PM-RAHAT designated. Call 108 and go to the nearest hospital.";
  }
}

/**
 * Converts a structured recommendation into the plain-language copy shown on the result screen.
 * Kept separate from the decision logic so the rule can be tested without UI wording.
 */
export function buildRecommendationCopy(recommendation: Recommendation): RecommendationCopy {
  const nearest = recommendation.nearest;
  const nearestName = nearest.hospital.name;
  const nearestEta = formatEtaMinutes(nearest.route.etaMinutes);
  const nearestVerdict = nearestVerdictFor(recommendation);

  if (recommendation.kind === "direct") {
    const destination = recommendation.destination;
    const destinationName = destination.hospital.name;
    const destinationEta = formatEtaMinutes(destination.route.etaMinutes);
    const delta = formatDeltaMinutes(recommendation.extraMinutes);

    if (recommendation.reasonCode === "nearest-is-best") {
      return {
        kindLabel: "Nearest hospital works",
        nearestVerdict,
        traumaMatchVerdict: "Same hospital — no bypass needed",
        reason: buildReason(
          recommendation,
          recommendation.reasonCode,
          nearestName,
          nearestEta,
          destinationName,
          destinationEta,
          delta,
        ),
      };
    }

    return {
      kindLabel: "Direct to capable care",
      nearestVerdict,
      traumaMatchVerdict: `Can treat and is PM-RAHAT designated (+${delta} drive)`,
      reason: buildReason(
        recommendation,
        recommendation.reasonCode,
        nearestName,
        nearestEta,
        destinationName,
        destinationEta,
        delta,
      ),
    };
  }

  if (recommendation.kind === "stabilize-transfer") {
    const target = recommendation.transferTarget;
    const targetName = target.hospital.name;
    const targetEta = formatEtaMinutes(target.route.etaMinutes);
    const delta = formatDeltaMinutes(recommendation.extraMinutes);

    return {
      kindLabel: "Stabilise, then transfer",
      nearestVerdict,
      traumaMatchVerdict: `Capable + PM-RAHAT designated, but +${delta} drive exceeds the ${recommendation.maxBypassMinutes}-min bypass limit. Go to the nearest hospital to stabilise and alert the transfer hospital.`,
      reason: buildReason(
        recommendation,
        recommendation.reasonCode,
        nearestName,
        nearestEta,
        targetName,
        targetEta,
        delta,
      ),
    };
  }

  return {
    kindLabel: "No capable PM-RAHAT match",
    nearestVerdict,
    traumaMatchVerdict: "No capable + PM-RAHAT designated hospital found in this dataset",
    reason: buildReason(
      recommendation,
      recommendation.reasonCode,
      nearestName,
      nearestEta,
      "",
      "",
      "",
    ),
  };
}
