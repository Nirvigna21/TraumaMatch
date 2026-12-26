import type { TraumaLevel } from "@/lib/types";

export interface InjuryRequirements {
  has_ct: boolean;
  has_icu: boolean;
  has_blood_bank: boolean;
  /** The hospital's trauma level must be numerically <= this value. Level 1 is the highest capability. */
  max_trauma_level: TraumaLevel;
}

export interface InjuryConfig {
  label: string;
  description: string;
  /** Short capacity hint shown on the injury card. */
  capacityHint: string;
  /** Key mapped to a lucide-react icon in the UI layer. */
  icon: "brain" | "droplets" | "heartPulse" | "bone" | "activity";
  requirements: InjuryRequirements;
}

/**
 * Single source of truth for injury labels and the injury -> required capabilities map.
 * These thresholds are illustrative triage rules for the prototype, not clinical guidance.
 */
export const INJURY_CONFIG = {
  head_injury: {
    label: "Head injury",
    description: "A blow to the head, confusion, or a suspected skull injury.",
    capacityHint: "CT scanner + ICU",
    icon: "brain",
    requirements: {
      has_ct: true,
      has_icu: true,
      has_blood_bank: false,
      max_trauma_level: 2,
    },
  },
  heavy_bleeding: {
    label: "Heavy bleeding",
    description: "Bleeding that will not stop with pressure, or suspected internal bleeding.",
    capacityHint: "Blood bank + ICU",
    icon: "droplets",
    requirements: {
      has_ct: false,
      has_icu: true,
      has_blood_bank: true,
      max_trauma_level: 2,
    },
  },
  unconscious: {
    label: "Unconscious",
    description: "Not responding, difficult to wake, or unresponsive after a crash.",
    capacityHint: "CT scanner + ICU",
    icon: "heartPulse",
    requirements: {
      has_ct: true,
      has_icu: true,
      has_blood_bank: false,
      max_trauma_level: 2,
    },
  },
  fracture: {
    label: "Fracture",
    description: "A visibly deformed limb, severe bone pain, or inability to move a limb.",
    capacityHint: "Level 1 or 2 trauma centre",
    icon: "bone",
    requirements: {
      has_ct: false,
      has_icu: false,
      has_blood_bank: false,
      max_trauma_level: 2,
    },
  },
  chest_injury: {
    label: "Chest injury",
    description: "Chest pain, difficulty breathing, or a crush injury to the chest.",
    capacityHint: "Level 1 trauma + ICU + blood bank",
    icon: "activity",
    requirements: {
      has_ct: false,
      has_icu: true,
      has_blood_bank: true,
      max_trauma_level: 1,
    },
  },
} as const satisfies Record<string, InjuryConfig>;

export type InjuryId = keyof typeof INJURY_CONFIG;

export const INJURY_IDS = Object.keys(INJURY_CONFIG) as InjuryId[];

export const MAX_SELECTED_INJURIES = 3;

export function isInjuryId(value: string): value is InjuryId {
  return value in INJURY_CONFIG;
}
