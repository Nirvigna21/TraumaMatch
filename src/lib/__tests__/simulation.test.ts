import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_BYPASS_MINUTES,
  SIMULATION_POINT_COUNT,
  SIMULATION_SEED,
} from "@/config/app";
import type { InjuryId } from "@/config/injuries";
import { getHospitalDataset } from "@/lib/hospitals";
import {
  buildNearestBaseline,
  buildTimeBuckets,
  buildTraumaMatchPlan,
  classifyOutcome,
  computePercentile,
  createSeededRandom,
  generateCrashPoints,
  runSimulation,
  summarizeMinutes,
} from "@/lib/simulation";
import { makeHospital, makeHospitalRoute } from "@/lib/__tests__/fixtures";
import type { AreaBounds, Hospital } from "@/lib/types";

const TEST_INJURIES: InjuryId[] = ["head_injury", "heavy_bleeding"];

const TINY_BOUNDS: AreaBounds = {
  south: -0.004,
  west: -0.004,
  north: 0.004,
  east: 0.004,
};

const NEAREST_INCAPABLE: Hospital = makeHospital({
  id: "nearest-incapable",
  name: "Nearest Incapable",
  lat: 0,
  lng: 0,
  has_ct: false,
  has_icu: false,
  has_blood_bank: false,
  trauma_level: 3,
  pm_rahat_designated: false,
});

const FAR_CAPABLE: Hospital = makeHospital({
  id: "far-capable",
  name: "Far Capable",
  lat: 0.1,
  lng: 0,
  has_ct: true,
  has_icu: true,
  has_blood_bank: true,
  trauma_level: 1,
  pm_rahat_designated: true,
});

describe("seeded crash points", () => {
  it("generates the same uniform points inside the bounds for the same seed", () => {
    const bounds: AreaBounds = { south: 17.4, west: 78.33, north: 17.5, east: 78.42 };
    const first = generateCrashPoints(bounds, 200, 42);
    const second = generateCrashPoints(bounds, 200, 42);
    const other = generateCrashPoints(bounds, 200, 43);

    expect(first).toEqual(second);
    expect(first).toHaveLength(200);
    expect(first).not.toEqual(other);
    expect(createSeededRandom(42)()).toBe(createSeededRandom(42)());

    for (const point of first) {
      expect(point.lat).toBeGreaterThanOrEqual(bounds.south);
      expect(point.lat).toBeLessThan(bounds.north);
      expect(point.lng).toBeGreaterThanOrEqual(bounds.west);
      expect(point.lng).toBeLessThan(bounds.east);
    }
  });

  it("rejects invalid point counts and bounds", () => {
    expect(() => generateCrashPoints(TINY_BOUNDS, 0, 1)).toThrow(/positive integer/);
    expect(() =>
      generateCrashPoints({ south: 10, west: 77, north: 10, east: 78 }, 10, 1),
    ).toThrow(/south < north/);
  });
});

describe("percentiles and summaries", () => {
  it("uses linear interpolation between order statistics", () => {
    const values = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5];
    expect(computePercentile(values, 0.5)).toBeCloseTo(5.5);
    expect(computePercentile(values, 0.9)).toBeCloseTo(9.1);
    expect(computePercentile(values, 0)).toBe(1);
    expect(computePercentile(values, 1)).toBe(10);
    expect(computePercentile([7], 0.5)).toBe(7);
    expect(values).toEqual([10, 1, 9, 2, 8, 3, 7, 4, 6, 5]);

    const summary = summarizeMinutes([10, 20, 30, 40]);
    expect(summary.medianMinutes).toBeCloseTo(25);
    expect(summary.p90Minutes).toBeCloseTo(37);
    expect(summary.meanMinutes).toBeCloseTo(25);
  });

  it("rejects empty inputs and invalid percentiles", () => {
    expect(() => computePercentile([], 0.5)).toThrow(/empty/);
    expect(() => computePercentile([1], Number.NaN)).toThrow(/finite/);
    expect(() => summarizeMinutes([])).toThrow(/empty/);
  });
});

describe("nearest-routing baseline and TraumaMatch plans", () => {
  const injuries = [...TEST_INJURIES];

  function planAtCrashPoint(maxBypassMinutes: number) {
    const point = { lat: 0, lng: 0 };
    const routes = [NEAREST_INCAPABLE, FAR_CAPABLE].map((hospital) => ({
      hospital,
      route: {
        from: point,
        to: { lat: hospital.lat, lng: hospital.lng },
        etaMinutes: hospital.id === "nearest-incapable" ? 1 : 20,
        distanceKm: 1,
        geometry: [],
        source: "estimated" as const,
      },
    }));
    return {
      baseline: buildNearestBaseline(routes, injuries),
      traumaMatch: buildTraumaMatchPlan(routes, injuries, maxBypassMinutes),
    };
  }

  it("includes the transfer leg in the nearest-routing baseline when the nearest lacks capability", () => {
    const { baseline } = planAtCrashPoint(20);
    expect(baseline.kind).toBe("stabilize-transfer");
    expect(baseline.destinationHospitalId).toBe("nearest-incapable");
    expect(baseline.transferHospitalId).toBe("far-capable");
    expect(baseline.transferMinutes).toBeGreaterThan(0);
    expect(baseline.minutes).toBeGreaterThan(1);
  });

  it("applies the bypass cap: stabilise at the nearest when extra drive exceeds the cap", () => {
    const { baseline, traumaMatch } = planAtCrashPoint(0);
    expect(traumaMatch.kind).toBe("stabilize-transfer");
    expect(traumaMatch.destinationHospitalId).toBe("nearest-incapable");
    expect(traumaMatch.transferHospitalId).toBe("far-capable");
    expect(traumaMatch.minutes).toBeCloseTo(baseline.minutes);
  });

  it("bypasses directly to the capable designated hospital when the cap allows it", () => {
    const { baseline, traumaMatch } = planAtCrashPoint(60);
    expect(traumaMatch.kind).toBe("direct");
    expect(traumaMatch.destinationHospitalId).toBe("far-capable");
    expect(traumaMatch.transferHospitalId).toBeNull();
    expect(traumaMatch.minutes).toBeLessThan(baseline.minutes);
    expect(classifyOutcome(traumaMatch.minutes - baseline.minutes)).toBe("sooner");
  });

  it("flags datasets with no capable hospital instead of inventing a destination", () => {
    const route = makeHospitalRoute(NEAREST_INCAPABLE, 4);
    const baseline = buildNearestBaseline([route], injuries);
    const traumaMatch = buildTraumaMatchPlan([route], injuries, 20);
    expect(baseline).toMatchObject({ kind: "no-capable", minutes: 4, transferHospitalId: null });
    expect(traumaMatch).toMatchObject({ kind: "no-match", minutes: 4 });
  });
});

describe("runSimulation on the sample dataset", () => {
  const dataset = getHospitalDataset();
  const referenceInjuries = dataset.meta.demo_scenario.injuries;

  it("runs 200 deterministic points with the dataset demo profile and configured seed", () => {
    const result = runSimulation({
      hospitals: dataset.hospitals,
      bounds: dataset.meta.area.bounds,
      areaName: dataset.meta.area.name,
      injuries: referenceInjuries,
    });

    expect(result.pointCount).toBe(SIMULATION_POINT_COUNT);
    expect(result.seed).toBe(SIMULATION_SEED);
    expect(result.maxBypassMinutes).toBe(DEFAULT_MAX_BYPASS_MINUTES);
    expect(result.injuries).toEqual(referenceInjuries);
    expect(result.points).toHaveLength(200);

    expect(result.outcomes.sooner + result.outcomes.same + result.outcomes.later).toBe(200);
    expect(
      result.planKinds.direct + result.planKinds.stabilizeTransfer + result.planKinds.noMatch,
    ).toBe(200);
    expect(
      result.baselinePlanKinds.direct +
        result.baselinePlanKinds["stabilize-transfer"] +
        result.baselinePlanKinds["no-capable"],
    ).toBe(200);

    expect(result.traumaMatch.medianMinutes).toBeGreaterThan(0);
    expect(result.traumaMatch.p90Minutes).toBeGreaterThanOrEqual(result.traumaMatch.medianMinutes);
    expect(result.baseline.p90Minutes).toBeGreaterThanOrEqual(result.baseline.medianMinutes);
    expect(result.medianMinutesSaved).toBeCloseTo(
      result.baseline.medianMinutes - result.traumaMatch.medianMinutes,
    );
    expect(result.p90MinutesSaved).toBeCloseTo(
      result.baseline.p90Minutes - result.traumaMatch.p90Minutes,
    );

    for (const point of result.points) {
      expect(point.lat).toBeGreaterThanOrEqual(dataset.meta.area.bounds.south);
      expect(point.lat).toBeLessThan(dataset.meta.area.bounds.north);
      expect(point.lng).toBeGreaterThanOrEqual(dataset.meta.area.bounds.west);
      expect(point.lng).toBeLessThan(dataset.meta.area.bounds.east);
      expect(point.baseline.minutes).toBeGreaterThan(0);
      expect(point.traumaMatch.minutes).toBeGreaterThan(0);
      expect(point.deltaMinutes).toBeCloseTo(point.traumaMatch.minutes - point.baseline.minutes);
      expect(point.outcome).toBe(classifyOutcome(point.deltaMinutes));
    }

    const again = runSimulation({
      hospitals: dataset.hospitals,
      bounds: dataset.meta.area.bounds,
      areaName: dataset.meta.area.name,
      injuries: referenceInjuries,
    });
    expect(again).toEqual(result);
  });

  it("caps TraumaMatch at the nearest hospital's baseline when the bypass cap is 0", () => {
    const result = runSimulation({
      hospitals: dataset.hospitals,
      bounds: dataset.meta.area.bounds,
      injuries: referenceInjuries,
      maxBypassMinutes: 0,
    });
    expect(result.maxBypassMinutes).toBe(0);
    expect(result.planKinds.direct + result.planKinds.stabilizeTransfer).toBe(200);
    // With no bypass allowed, TraumaMatch never sends the patient past a capable nearest hospital,
    // and when the nearest is incapable both plans stabilise and transfer.
    for (const point of result.points) {
      expect(point.outcome).not.toBe("later");
    }
  });

  it("builds 5-minute traffic-time buckets that account for every point in both plans", () => {
    const result = runSimulation({
      hospitals: dataset.hospitals,
      bounds: dataset.meta.area.bounds,
      injuries: referenceInjuries,
    });
    const buckets = buildTimeBuckets(result.points, 5);
    expect(buckets.length).toBeGreaterThan(0);
    expect(buckets[0].startMinutes).toBe(0);
    expect(buckets.every((bucket) => bucket.endMinutes - bucket.startMinutes === 5)).toBe(true);
    expect(buckets.reduce((sum, bucket) => sum + bucket.baselineCount, 0)).toBe(200);
    expect(buckets.reduce((sum, bucket) => sum + bucket.traumaMatchCount, 0)).toBe(200);
    expect(buildTimeBuckets([], 5)).toEqual([]);
    expect(() => buildTimeBuckets(result.points, 0)).toThrow(/positive/);
  });

  it("handles the tiny synthetic area with both plans", () => {
    const result = runSimulation({
      hospitals: [NEAREST_INCAPABLE, FAR_CAPABLE],
      bounds: TINY_BOUNDS,
      maxBypassMinutes: 60,
      pointCount: 12,
      seed: 7,
      injuries: [...TEST_INJURIES],
    });
    expect(result.pointCount).toBe(12);
    expect(result.planKinds.direct).toBe(12);
    expect(result.baselinePlanKinds["stabilize-transfer"]).toBe(12);
    expect(result.outcomes.later).toBe(0);
    expect(result.outcomes.sooner).toBe(12);
  });

  it("rejects empty hospital and injury lists", () => {
    const bounds = dataset.meta.area.bounds;
    expect(() =>
      runSimulation({ hospitals: [], bounds, injuries: referenceInjuries }),
    ).toThrow(/hospital/);
    expect(() =>
      runSimulation({ hospitals: dataset.hospitals, bounds, injuries: [] }),
    ).toThrow(/injury/);
  });
});
