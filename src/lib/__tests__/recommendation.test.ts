import { describe, expect, it } from "vitest";
import { recommend } from "@/lib/recommendation";
import { buildRecommendationCopy } from "@/lib/recommendation-copy";
import {
  capableDesignatedA,
  capableDesignatedB,
  capableNotDesignated,
  designatedButIncapable,
  incapable,
  makeHospital,
  makeHospitalRoute,
} from "@/lib/__tests__/fixtures";

const DEMO_INJURIES = ["head_injury", "heavy_bleeding"] as const;

describe("recommend", () => {
  it("bypasses an incapable nearest hospital for the fastest capable designated hospital", () => {
    const result = recommend(
      [
        makeHospitalRoute(capableDesignatedA, 10),
        makeHospitalRoute(incapable, 7),
        makeHospitalRoute(capableDesignatedB, 8),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.destination.hospital.id).toBe(capableDesignatedB.id);
    expect(result.reasonCode).toBe("nearest-incapable-bypass");
    expect(result.extraMinutes).toBeCloseTo(1);
  });

  it("uses the nearest hospital directly when it already meets every requirement", () => {
    const result = recommend(
      [
        makeHospitalRoute(capableDesignatedB, 5),
        makeHospitalRoute(capableDesignatedA, 12),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.destination.hospital.id).toBe(capableDesignatedB.id);
    expect(result.reasonCode).toBe("nearest-is-best");
    expect(result.extraMinutes).toBe(0);
  });

  it("allows a bypass when extra drive equals the cap", () => {
    const result = recommend(
      [
        makeHospitalRoute(incapable, 5),
        makeHospitalRoute(capableDesignatedA, 25),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.destination.hospital.id).toBe(capableDesignatedA.id);
    expect(result.extraMinutes).toBe(20);
    expect(result.reasonCode).toBe("nearest-incapable-bypass");
  });

  it("recommends stabilise-and-transfer when extra drive exceeds the cap", () => {
    const result = recommend(
      [
        makeHospitalRoute(incapable, 5),
        makeHospitalRoute(capableDesignatedA, 25.1),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("stabilize-transfer");
    if (result.kind !== "stabilize-transfer") return;
    expect(result.destination.hospital.id).toBe(incapable.id);
    expect(result.transferTarget.hospital.id).toBe(capableDesignatedA.id);
    expect(result.directCandidate.hospital.id).toBe(capableDesignatedA.id);
    expect(result.extraMinutes).toBeCloseTo(20.1);
    expect(result.reasonCode).toBe("bypass-exceeds-cap");
  });

  it("treats a capable non-designated nearest hospital as a bypass over the nearest", () => {
    const result = recommend(
      [
        makeHospitalRoute(capableNotDesignated, 8),
        makeHospitalRoute(capableDesignatedA, 15),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.nearest.hospital.id).toBe(capableNotDesignated.id);
    expect(result.destination.hospital.id).toBe(capableDesignatedA.id);
    expect(result.reasonCode).toBe("nearest-capable-not-designated");
    expect(result.extraMinutes).toBeCloseTo(7);
  });

  it("ignores designated hospitals that lack the required capabilities", () => {
    const result = recommend(
      [
        makeHospitalRoute(designatedButIncapable, 3),
        makeHospitalRoute(incapable, 4),
        makeHospitalRoute(capableDesignatedA, 10),
      ],
      ["head_injury"],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.destination.hospital.id).toBe(capableDesignatedA.id);
    expect(result.nearest.hospital.id).toBe(designatedButIncapable.id);
    expect(result.nearestCapability.capable).toBe(false);
  });

  it("picks the fastest capable designated hospital, not every capable hospital", () => {
    const result = recommend(
      [
        makeHospitalRoute(capableNotDesignated, 6),
        makeHospitalRoute(capableDesignatedA, 14),
        makeHospitalRoute(capableDesignatedB, 11),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.fastestCapableDesignated.hospital.id).toBe(capableDesignatedB.id);
    expect(result.destination.hospital.id).toBe(capableDesignatedB.id);
  });

  it("returns a no-match result when no capable designated hospital exists", () => {
    const result = recommend(
      [
        makeHospitalRoute(incapable, 4),
        makeHospitalRoute(capableNotDesignated, 9),
      ],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("no-match");
    if (result.kind !== "no-match") return;
    expect(result.nearest.hospital.id).toBe(incapable.id);
    expect(result.nearestCapable?.hospital.id).toBe(capableNotDesignated.id);
    expect(result.fastestCapableDesignated).toBeNull();
    expect(result.reasonCode).toBe("no-designated-match");
  });

  it("breaks ETA ties deterministically by hospital id", () => {
    const a = makeHospital({
      id: "aa-hospital",
      name: "AA Hospital",
    });
    const b = makeHospital({ id: "zz-hospital", name: "ZZ Hospital" });

    const result = recommend(
      [makeHospitalRoute(b, 10), makeHospitalRoute(a, 10)],
      [...DEMO_INJURIES],
      20,
    );

    expect(result.kind).toBe("direct");
    if (result.kind !== "direct") return;
    expect(result.nearest.hospital.id).toBe(a.id);
  });

  it("rejects empty routes or empty injuries", () => {
    expect(() => recommend([], [...DEMO_INJURIES], 20)).toThrow();
    expect(() =>
      recommend([makeHospitalRoute(capableDesignatedA, 10)], [], 20),
    ).toThrow();
  });
});

describe("buildRecommendationCopy", () => {
  it("explains a bypass with missing capabilities and added time", () => {
    const result = recommend(
      [
        makeHospitalRoute(incapable, 4),
        makeHospitalRoute(capableDesignatedA, 11),
      ],
      [...DEMO_INJURIES],
      20,
    );
    const copy = buildRecommendationCopy(result);

    expect(copy.kindLabel).toBe("Direct to capable care");
    expect(copy.nearestVerdict).toContain("Cannot treat this");
    expect(copy.reason).toContain("Incapable");
    expect(copy.reason).toContain("Capable Designated A");
    expect(copy.reason).toContain("adding 7 min");
  });

  it("explains why a long bypass becomes stabilise-and-transfer", () => {
    const result = recommend(
      [
        makeHospitalRoute(incapable, 5),
        makeHospitalRoute(capableDesignatedA, 30),
      ],
      [...DEMO_INJURIES],
      20,
    );
    const copy = buildRecommendationCopy(result);

    expect(copy.kindLabel).toBe("Stabilise, then transfer");
    expect(copy.reason).toContain("30 min");
    expect(copy.reason).toContain("exceeds the 20-min bypass limit");
    expect(copy.reason).toContain("alert Capable Designated A for transfer");
  });

  it("explains that no bypass is needed when the nearest hospital works", () => {
    const result = recommend(
      [makeHospitalRoute(capableDesignatedA, 9)],
      [...DEMO_INJURIES],
      20,
    );
    const copy = buildRecommendationCopy(result);

    expect(copy.kindLabel).toBe("Nearest hospital works");
    expect(copy.reason).toContain("No bypass is needed.");
  });
});
