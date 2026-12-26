import { Activity, Bone, Brain, Droplets, HeartPulse, type LucideIcon } from "lucide-react";
import type { InjuryId } from "@/config/injuries";

export const INJURY_ICONS: Record<InjuryId, LucideIcon> = {
  head_injury: Brain,
  heavy_bleeding: Droplets,
  unconscious: HeartPulse,
  fracture: Bone,
  chest_injury: Activity,
};
