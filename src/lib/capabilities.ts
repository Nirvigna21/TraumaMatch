import { INJURY_CONFIG, type InjuryId, type InjuryRequirements } from "@/config/injuries";
import type { Hospital, TraumaLevel } from "@/lib/types";

export interface CapabilityCheck {
  capable: boolean;
  /** Human-readable requirements the hospital does not meet. Empty when capable. */
  missing: string[];
}

export function describeTraumaRequirement(level: TraumaLevel): string {
  if (level === 1) return "Level 1 trauma centre";
  if (level === 2) return "Level 1 or 2 trauma centre";
  return "trauma centre";
}

export function getTraumaLevelLabel(level: TraumaLevel): string {
  return `Trauma level ${level}`;
}

/**
 * Combines requirements for a set of injuries.
 * Every selected injury's resources are required, and the strictest trauma-level ceiling wins.
 */
export function getCombinedRequirement(injuryIds: readonly InjuryId[]): InjuryRequirements | null {
  if (injuryIds.length === 0) return null;

  const combined = injuryIds.reduce<InjuryRequirements>(
    (acc, injuryId) => {
      const req = INJURY_CONFIG[injuryId].requirements;
      return {
        has_ct: acc.has_ct || req.has_ct,
        has_icu: acc.has_icu || req.has_icu,
        has_blood_bank: acc.has_blood_bank || req.has_blood_bank,
        max_trauma_level: Math.min(acc.max_trauma_level, req.max_trauma_level) as TraumaLevel,
      };
    },
    { has_ct: false, has_icu: false, has_blood_bank: false, max_trauma_level: 3 },
  );

  return combined;
}

export function checkCapabilities(
  hospital: Hospital,
  requirements: InjuryRequirements,
): CapabilityCheck {
  const missing: string[] = [];

  if (requirements.has_ct && !hospital.has_ct) missing.push("CT scanner");
  if (requirements.has_icu && !hospital.has_icu) missing.push("ICU");
  if (requirements.has_blood_bank && !hospital.has_blood_bank) missing.push("blood bank");
  if (hospital.trauma_level > requirements.max_trauma_level) {
    missing.push(describeTraumaRequirement(requirements.max_trauma_level));
  }

  return { capable: missing.length === 0, missing };
}

export function isHospitalCapableFor(
  hospital: Hospital,
  injuryIds: readonly InjuryId[],
): boolean {
  const requirement = getCombinedRequirement(injuryIds);
  if (!requirement) return false;
  return checkCapabilities(hospital, requirement).capable;
}

/** Capabilities present at a hospital, for chip rows on cards. */
export function getAvailableCapabilityLabels(hospital: Hospital): string[] {
  const labels: string[] = [];
  if (hospital.has_ct) labels.push("CT scanner");
  if (hospital.has_icu) labels.push("ICU");
  if (hospital.has_blood_bank) labels.push("Blood bank");
  labels.push(getTraumaLevelLabel(hospital.trauma_level));
  return labels;
}

export function getInjuryRequirementSummary(injuryIds: readonly InjuryId[]): string[] {
  const requirement = getCombinedRequirement(injuryIds);
  if (!requirement) return [];

  const labels: string[] = [];
  if (requirement.has_ct) labels.push("CT scanner");
  if (requirement.has_icu) labels.push("ICU");
  if (requirement.has_blood_bank) labels.push("blood bank");
  if (requirement.max_trauma_level < 3) {
    labels.push(describeTraumaRequirement(requirement.max_trauma_level));
  }
  return labels;
}
