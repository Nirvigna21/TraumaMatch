import {
  DEFAULT_MAX_BYPASS_MINUTES,
  SIMULATION_POINT_COUNT,
  SIMULATION_SEED,
} from "@/config/app";
import type { InjuryId } from "@/config/injuries";
import { checkCapabilities, getCombinedRequirement } from "@/lib/capabilities";
import { fallbackRoute, modeledEtaMinutes } from "@/lib/geo";
import {
  recommend,
  sortHospitalRoutes,
  type HospitalRoute,
  type Recommendation,
} from "@/lib/recommendation";
import type { AreaBounds, Hospital, LatLng } from "@/lib/types";

export type SimulationOutcome = "sooner" | "same" | "later";

export type BaselinePlanKind = "direct" | "stabilize-transfer" | "no-capable";

export interface BaselinePlan {
  kind: BaselinePlanKind;
  /** Minutes from the crash point until the patient reaches a hospital able to treat them. */
  minutes: number;
  nearestHospitalId: string;
  destinationHospitalId: string;
  /** Hospital receiving the patient after stabilisation, when the nearest hospital cannot treat them. */
  transferHospitalId: string | null;
  /** Time spent at the nearest hospital plus the modelled transfer drive; 0 for direct arrival. */
  transferMinutes: number;
}

export interface TraumaMatchPlan {
  kind: Recommendation["kind"];
  /** Minutes from the crash point until the patient reaches definitive trauma care. */
  minutes: number;
  /** Immediate destination: the chosen hospital, or the nearest hospital for no-match. */
  destinationHospitalId: string;
  transferHospitalId: string | null;
  /** Extra direct drive over the nearest hospital before the bypass cap is applied. */
  extraMinutes: number;
}

export interface SimulationPoint {
  index: number;
  lat: number;
  lng: number;
  baseline: BaselinePlan;
  traumaMatch: TraumaMatchPlan;
  /** TraumaMatch minutes minus nearest-routing minutes. Negative values mean TraumaMatch is sooner. */
  deltaMinutes: number;
  outcome: SimulationOutcome;
}

export interface MinuteSummary {
  medianMinutes: number;
  p90Minutes: number;
  meanMinutes: number;
}

export interface SimulationResult {
  seed: number;
  pointCount: number;
  injuries: InjuryId[];
  maxBypassMinutes: number;
  areaName: string;
  bounds: AreaBounds;
  points: SimulationPoint[];
  baseline: MinuteSummary;
  traumaMatch: MinuteSummary;
  /** Baseline median minus TraumaMatch median; positive means TraumaMatch is faster. */
  medianMinutesSaved: number;
  /** Baseline p90 minus TraumaMatch p90; positive means TraumaMatch is faster. */
  p90MinutesSaved: number;
  outcomes: Record<SimulationOutcome, number>;
  planKinds: {
    direct: number;
    stabilizeTransfer: number;
    noMatch: number;
  };
  baselinePlanKinds: Record<BaselinePlanKind, number>;
}

export interface RunSimulationInput {
  hospitals: readonly Hospital[];
  bounds: AreaBounds;
  areaName?: string;
  /** Reference injury profile; pass the dataset demo scenario's injuries so both stay in sync. */
  injuries: readonly InjuryId[];
  maxBypassMinutes?: number;
  pointCount?: number;
  seed?: number;
}

/** Differences below this are treated as identical arrival times (floating-point noise). */
export const SAME_TIME_EPSILON_MINUTES = 1e-6;

/**
 * Small deterministic PRNG (mulberry32). Same seed -> same 200 crash points on every device,
 * so the simulation can be reviewed and reproduced.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return function nextRandom(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniformly samples latitude/longitude points inside the pilot-area bounding box. */
export function generateCrashPoints(
  bounds: AreaBounds,
  count: number,
  seed: number,
): LatLng[] {
  if (!Number.isInteger(count) || count <= 0) {
    throw new Error("Simulation point count must be a positive integer.");
  }
  if (bounds.south >= bounds.north || bounds.west >= bounds.east) {
    throw new Error("Simulation bounds must satisfy south < north and west < east.");
  }

  const random = createSeededRandom(seed);
  const latSpan = bounds.north - bounds.south;
  const lngSpan = bounds.east - bounds.west;
  const points: LatLng[] = [];

  for (let index = 0; index < count; index += 1) {
    points.push({
      lat: bounds.south + random() * latSpan,
      lng: bounds.west + random() * lngSpan,
    });
  }

  return points;
}

/**
 * Linear-interpolated percentile (same definition as NumPy's default / R type 7).
 * Returns the value at position (n - 1) * p in the sorted sample.
 */
export function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) {
    throw new Error("Cannot compute a percentile of an empty list.");
  }
  if (!Number.isFinite(percentile)) {
    throw new Error("Percentile must be a finite number between 0 and 1.");
  }

  const p = Math.min(1, Math.max(0, percentile));
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * p;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);

  if (lowerIndex === upperIndex) return sorted[lowerIndex];

  const fraction = position - lowerIndex;
  return sorted[lowerIndex] + (sorted[upperIndex] - sorted[lowerIndex]) * fraction;
}

export function summarizeMinutes(values: readonly number[]): MinuteSummary {
  if (values.length === 0) {
    throw new Error("Cannot summarize an empty list of times.");
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return {
    medianMinutes: computePercentile(values, 0.5),
    p90Minutes: computePercentile(values, 0.9),
    meanMinutes: total / values.length,
  };
}

function modeledHospitalRoutes(point: LatLng, hospitals: readonly Hospital[]): HospitalRoute[] {
  return hospitals.map((hospital) => ({
    hospital,
    route: fallbackRoute(point, hospital),
  }));
}

/**
 * Nearest-hospital routing baseline (what a "go to the closest hospital" rule produces):
 * - Nearest hospital can treat the injuries -> direct arrival there.
 * - Nearest hospital cannot treat them -> stabilise there, then transfer to the fastest
 *   hospital that can treat them (capability only; designation is not required in this baseline).
 * - No hospital in the dataset can treat them -> nearest hospital only, flagged "no-capable".
 */
export function buildNearestBaseline(
  hospitalRoutes: readonly HospitalRoute[],
  injuries: readonly InjuryId[],
): BaselinePlan {
  const requirement = getCombinedRequirement(injuries);
  if (!requirement) {
    throw new Error("Could not derive capability requirements for the selected injuries.");
  }

  const sorted = sortHospitalRoutes(hospitalRoutes);
  const nearest = sorted[0];
  if (checkCapabilities(nearest.hospital, requirement).capable) {
    return {
      kind: "direct",
      minutes: nearest.route.etaMinutes,
      nearestHospitalId: nearest.hospital.id,
      destinationHospitalId: nearest.hospital.id,
      transferHospitalId: null,
      transferMinutes: 0,
    };
  }

  const capable = sorted.find((candidate) =>
    checkCapabilities(candidate.hospital, requirement).capable,
  );
  if (!capable) {
    return {
      kind: "no-capable",
      minutes: nearest.route.etaMinutes,
      nearestHospitalId: nearest.hospital.id,
      destinationHospitalId: nearest.hospital.id,
      transferHospitalId: null,
      transferMinutes: 0,
    };
  }

  const transferMinutes = modeledEtaMinutes(nearest.hospital, capable.hospital);
  return {
    kind: "stabilize-transfer",
    minutes: nearest.route.etaMinutes + transferMinutes,
    nearestHospitalId: nearest.hospital.id,
    destinationHospitalId: nearest.hospital.id,
    transferHospitalId: capable.hospital.id,
    transferMinutes,
  };
}

/**
 * Time to definitive care under the TraumaMatch recommendation, using the same modelled
 * drive times and the configured bypass cap.
 */
export function buildTraumaMatchPlan(
  hospitalRoutes: readonly HospitalRoute[],
  injuries: readonly InjuryId[],
  maxBypassMinutes: number,
): TraumaMatchPlan {
  const recommendation = recommend(hospitalRoutes, injuries, maxBypassMinutes);

  if (recommendation.kind === "direct") {
    return {
      kind: "direct",
      minutes: recommendation.destination.route.etaMinutes,
      destinationHospitalId: recommendation.destination.hospital.id,
      transferHospitalId: null,
      extraMinutes: recommendation.extraMinutes,
    };
  }

  if (recommendation.kind === "stabilize-transfer") {
    const transferMinutes = modeledEtaMinutes(
      recommendation.nearest.hospital,
      recommendation.transferTarget.hospital,
    );
    return {
      kind: "stabilize-transfer",
      minutes: recommendation.nearest.route.etaMinutes + transferMinutes,
      destinationHospitalId: recommendation.nearest.hospital.id,
      transferHospitalId: recommendation.transferTarget.hospital.id,
      extraMinutes: recommendation.extraMinutes,
    };
  }

  return {
    kind: "no-match",
    minutes: recommendation.nearest.route.etaMinutes,
    destinationHospitalId: recommendation.nearest.hospital.id,
    transferHospitalId: null,
    extraMinutes: 0,
  };
}

export function classifyOutcome(deltaMinutes: number): SimulationOutcome {
  if (deltaMinutes < -SAME_TIME_EPSILON_MINUTES) return "sooner";
  if (deltaMinutes > SAME_TIME_EPSILON_MINUTES) return "later";
  return "same";
}

/**
 * Runs the deterministic 200-point comparison in the pilot area.
 * All ETAs use the modelled road formula (straight-line x 1.4 at 40 km/h), not OSRM,
 * so the simulation is instant, offline-capable and reproducible.
 */
export function runSimulation({
  hospitals,
  bounds,
  areaName = "Pilot area",
  injuries,
  maxBypassMinutes = DEFAULT_MAX_BYPASS_MINUTES,
  pointCount = SIMULATION_POINT_COUNT,
  seed = SIMULATION_SEED,
}: RunSimulationInput): SimulationResult {
  if (hospitals.length === 0) {
    throw new Error("At least one hospital is required to run the simulation.");
  }
  if (injuries.length === 0) {
    throw new Error("At least one reference injury is required to run the simulation.");
  }
  const safeCap = Number.isFinite(maxBypassMinutes) ? Math.max(0, maxBypassMinutes) : 0;

  const crashPoints = generateCrashPoints(bounds, pointCount, seed);
  const points: SimulationPoint[] = crashPoints.map((crashPoint, index) => {
    const hospitalRoutes = modeledHospitalRoutes(crashPoint, hospitals);
    const baseline = buildNearestBaseline(hospitalRoutes, injuries);
    const traumaMatch = buildTraumaMatchPlan(hospitalRoutes, injuries, safeCap);
    const deltaMinutes = traumaMatch.minutes - baseline.minutes;

    return {
      index,
      lat: crashPoint.lat,
      lng: crashPoint.lng,
      baseline,
      traumaMatch,
      deltaMinutes,
      outcome: classifyOutcome(deltaMinutes),
    };
  });

  const baselineSummary = summarizeMinutes(points.map((point) => point.baseline.minutes));
  const traumaMatchSummary = summarizeMinutes(points.map((point) => point.traumaMatch.minutes));

  const outcomes: Record<SimulationOutcome, number> = { sooner: 0, same: 0, later: 0 };
  const baselinePlanKinds: Record<BaselinePlanKind, number> = {
    direct: 0,
    "stabilize-transfer": 0,
    "no-capable": 0,
  };
  const planKinds = { direct: 0, stabilizeTransfer: 0, noMatch: 0 };

  for (const point of points) {
    outcomes[point.outcome] += 1;
    baselinePlanKinds[point.baseline.kind] += 1;
    if (point.traumaMatch.kind === "direct") planKinds.direct += 1;
    else if (point.traumaMatch.kind === "stabilize-transfer") planKinds.stabilizeTransfer += 1;
    else planKinds.noMatch += 1;
  }

  return {
    seed,
    pointCount,
    injuries: [...injuries],
    maxBypassMinutes: safeCap,
    areaName,
    bounds,
    points,
    baseline: baselineSummary,
    traumaMatch: traumaMatchSummary,
    medianMinutesSaved: baselineSummary.medianMinutes - traumaMatchSummary.medianMinutes,
    p90MinutesSaved: baselineSummary.p90Minutes - traumaMatchSummary.p90Minutes,
    outcomes,
    planKinds,
    baselinePlanKinds,
  };
}

/** Histogram-friendly grouping of the two travel-time distributions. */
export interface TimeBucket {
  /** Lower bound of the bucket in minutes (inclusive). */
  startMinutes: number;
  /** Upper bound of the bucket in minutes (exclusive, except the last bucket). */
  endMinutes: number;
  baselineCount: number;
  traumaMatchCount: number;
}

/**
 * Builds shared time-to-care buckets for both plans so the chart compares like with like.
 * `bucketWidthMinutes` must be positive; buckets cover 0 up to at least the slowest plan.
 */
export function buildTimeBuckets(
  points: readonly SimulationPoint[],
  bucketWidthMinutes = 5,
): TimeBucket[] {
  if (points.length === 0) return [];
  if (!(bucketWidthMinutes > 0) || !Number.isFinite(bucketWidthMinutes)) {
    throw new Error("Bucket width must be a positive number of minutes.");
  }

  let slowest = 0;
  for (const point of points) {
    slowest = Math.max(slowest, point.baseline.minutes, point.traumaMatch.minutes);
  }
  const bucketCount = Math.max(1, Math.ceil((slowest + 1e-9) / bucketWidthMinutes));

  const buckets: TimeBucket[] = Array.from({ length: bucketCount }, (_, index) => ({
    startMinutes: index * bucketWidthMinutes,
    endMinutes: (index + 1) * bucketWidthMinutes,
    baselineCount: 0,
    traumaMatchCount: 0,
  }));

  const bucketIndex = (minutes: number) =>
    Math.min(bucketCount - 1, Math.max(0, Math.floor(minutes / bucketWidthMinutes)));

  for (const point of points) {
    buckets[bucketIndex(point.baseline.minutes)].baselineCount += 1;
    buckets[bucketIndex(point.traumaMatch.minutes)].traumaMatchCount += 1;
  }

  return buckets;
}
