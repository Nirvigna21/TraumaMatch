import { describe, expect, it } from "vitest";
import rawDataset from "../../../data/hospitals.json";
import {
  getDemoScenario,
  getHospitalDataset,
  isSampleDataset,
  parseHospitalDataset,
  validateHospitalDataset,
} from "@/lib/hospitals";
import { applyAlertMutation, updateAlertStatus } from "@/lib/alerts/store";
import type { ErAlert } from "@/lib/alerts/types";

describe("hospital dataset", () => {
  it("loads and validates the pilot file with unverified designations marked", () => {
    const dataset = getHospitalDataset();
    expect(validateHospitalDataset(rawDataset)).toEqual([]);
    expect(dataset.hospitals).toHaveLength(10);
    expect(dataset.meta.data_status).toBe("SAMPLE");
    expect(dataset.meta.area.bounds).toEqual({
      south: 17.4,
      west: 78.33,
      north: 17.5,
      east: 78.42,
    });
    expect(dataset.meta.area.center).toEqual({ lat: 17.44, lng: 78.365 });
    expect(isSampleDataset(dataset)).toBe(true);
    expect(dataset.hospitals.every((hospital) => hospital.designation_verified === false)).toBe(
      true,
    );
    expect(
      dataset.hospitals.every(
        (hospital) =>
          !hospital.name.startsWith("SAMPLE") &&
          typeof hospital.capabilities_note === "string" &&
          hospital.capabilities_note.length > 0,
      ),
    ).toBe(true);
  });

  it("defaults designation_verified to false when omitted", () => {
    const withoutFlag = structuredClone(rawDataset) as unknown as {
      hospitals: Record<string, unknown>[];
    };
    delete withoutFlag.hospitals[0].designation_verified;
    expect(validateHospitalDataset(withoutFlag)).toEqual([]);
    const parsed = parseHospitalDataset(withoutFlag);
    expect(parsed.hospitals[0].designation_verified).toBe(false);
  });

  it("rejects duplicate ids, invalid trauma levels, flags and missing notes", () => {
    const broken = structuredClone(rawDataset) as unknown as {
      hospitals: Record<string, unknown>[];
    };
    broken.hospitals[1].id = broken.hospitals[0].id;
    broken.hospitals[1].trauma_level = 5;
    broken.hospitals[1].has_ct = "yes";
    broken.hospitals[1].designation_verified = "no";
    broken.hospitals[1].capabilities_note = "";

    const errors = validateHospitalDataset(broken);
    expect(errors.some((error) => error.includes("duplicated"))).toBe(true);
    expect(errors.some((error) => error.includes("trauma_level"))).toBe(true);
    expect(errors.some((error) => error.includes("has_ct"))).toBe(true);
    expect(errors.some((error) => error.includes("designation_verified"))).toBe(true);
    expect(errors.some((error) => error.includes("capabilities_note"))).toBe(true);
    expect(() => parseHospitalDataset(broken)).toThrow(/Invalid hospital dataset/);
  });

  it("resolves the demo scenario from the dataset and keeps it inside the pilot area", () => {
    const dataset = getHospitalDataset();
    const scenario = getDemoScenario(dataset);
    const { bounds } = dataset.meta.area;

    expect(scenario.location.source).toBe("demo");
    expect(scenario.location.label).toBe(dataset.meta.demo_scenario.location.label);
    expect(scenario.location.lat).toBeGreaterThanOrEqual(bounds.south);
    expect(scenario.location.lat).toBeLessThanOrEqual(bounds.north);
    expect(scenario.location.lng).toBeGreaterThanOrEqual(bounds.west);
    expect(scenario.location.lng).toBeLessThanOrEqual(bounds.east);
    expect(scenario.injuryIds).toEqual(dataset.meta.demo_scenario.injuries);
    expect(scenario.injuryIds.length).toBeGreaterThan(0);

    // Returned arrays are copies, so Demo mode cannot mutate the cached dataset.
    scenario.injuryIds.push("fracture");
    expect(dataset.meta.demo_scenario.injuries).not.toContain("fracture");
  });

  it("rejects demo scenarios outside the pilot area or with invalid injuries", () => {
    const broken = structuredClone(rawDataset) as {
      meta: {
        demo_scenario: {
          location: { lat: number; lng: number; label: string };
          injuries: string[];
        };
      };
    };
    broken.meta.demo_scenario.location.lat = 0;
    broken.meta.demo_scenario.injuries = ["head_injury", "not_an_injury"];
    const errors = validateHospitalDataset(broken);
    expect(errors.some((error) => error.includes("fall inside meta.area.bounds"))).toBe(true);
    expect(errors.some((error) => error.includes("not a supported injury id"))).toBe(true);

    const missing = structuredClone(rawDataset) as Record<string, unknown>;
    const meta = { ...(missing.meta as Record<string, unknown>) };
    delete meta.demo_scenario;
    missing.meta = meta;
    expect(
      validateHospitalDataset(missing).some((error) => error.includes("demo_scenario")),
    ).toBe(true);
  });
});

function makeAlert(overrides: Partial<ErAlert> = {}): ErAlert {
  return {
    id: "alert-1",
    incidentId: "incident-1",
    hospitalId: "hospital-a",
    hospitalName: "Hospital A",
    role: "destination",
    injuries: ["head_injury"],
    location: { lat: 17.438, lng: 78.366, label: "Demo" },
    createdAt: 1_000,
    arrivalAt: 1_600_000,
    etaMinutes: 10,
    etaSource: "osrm",
    mode: "direct",
    status: "incoming",
    statusUpdatedAt: 1_000,
    ...overrides,
  };
}

describe("alert store helpers", () => {
  it("upserts, updates and removes alerts immutably", () => {
    const first = makeAlert();
    const list = applyAlertMutation([], { type: "upsert", alert: first });
    expect(list).toHaveLength(1);

    const acknowledged = updateAlertStatus(first, "acknowledged", 2_000);
    const updated = applyAlertMutation(list, { type: "upsert", alert: acknowledged });
    expect(updated[0].status).toBe("acknowledged");
    expect(updated[0].statusUpdatedAt).toBe(2_000);
    expect(list[0].status).toBe("incoming");

    expect(applyAlertMutation(updated, { type: "remove", alertId: "alert-1" })).toEqual([]);
  });
});
