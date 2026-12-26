import { describe, expect, it } from "vitest";
import {
  checkCapabilities,
  getCombinedRequirement,
  isHospitalCapableFor,
} from "@/lib/capabilities";
import {
  capableNotDesignated,
  designatedButIncapable,
  incapable,
  makeHospital,
} from "@/lib/__tests__/fixtures";

describe("injury capability requirements", () => {
  it("combines resources as a union and keeps the strictest trauma level", () => {
    const combined = getCombinedRequirement(["head_injury", "heavy_bleeding", "fracture"]);
    expect(combined).toEqual({
      has_ct: true,
      has_icu: true,
      has_blood_bank: true,
      max_trauma_level: 2,
    });
  });

  it("lets chest injury require a level 1 trauma centre", () => {
    const combined = getCombinedRequirement(["fracture", "chest_injury"]);
    expect(combined?.max_trauma_level).toBe(1);
    expect(combined?.has_icu).toBe(true);
    expect(combined?.has_blood_bank).toBe(true);
  });

  it("returns null when no injuries are selected", () => {
    expect(getCombinedRequirement([])).toBeNull();
  });

  it("reports every missing requirement", () => {
    const requirement = getCombinedRequirement(["head_injury", "heavy_bleeding"]);
    expect(requirement).not.toBeNull();
    expect(checkCapabilities(incapable, requirement!)).toEqual({
      capable: false,
      missing: ["CT scanner", "ICU", "blood bank", "Level 1 or 2 trauma centre"],
    });
  });

  it("reports only the missing trauma level when resources are present", () => {
    const levelThree = makeHospital({
      id: "level-three",
      name: "Level Three",
      trauma_level: 3,
    });
    const check = checkCapabilities(levelThree, getCombinedRequirement(["fracture"])!);
    expect(check.capable).toBe(false);
    expect(check.missing).toEqual(["Level 1 or 2 trauma centre"]);
  });

  it("treats a designated hospital without CT as incapable of CT-dependent injuries", () => {
    expect(isHospitalCapableFor(designatedButIncapable, ["head_injury"])).toBe(false);
    expect(isHospitalCapableFor(designatedButIncapable, ["heavy_bleeding"])).toBe(true);
  });

  it("accepts a hospital that meets every requirement", () => {
    const check = checkCapabilities(
      capableNotDesignated,
      getCombinedRequirement(["chest_injury"])!,
    );
    expect(check).toEqual({ capable: true, missing: [] });
  });
});
