import rawDataset from "../../data/hospitals.json";
import { isInjuryId, MAX_SELECTED_INJURIES } from "@/config/injuries";
import type {
  DemoScenario,
  Hospital,
  HospitalDataset,
  TraumaLevel,
} from "@/lib/types";

const HOSPITAL_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isLatitude(value: unknown): value is number {
  return isFiniteNumber(value) && value >= -90 && value <= 90;
}

function isLongitude(value: unknown): value is number {
  return isFiniteNumber(value) && value >= -180 && value <= 180;
}

function isTraumaLevel(value: unknown): value is TraumaLevel {
  return value === 1 || value === 2 || value === 3;
}

/**
 * Validates a hospital dataset against the same rules as data/hospitals.schema.json.
 * Returns a list of human-readable problems; an empty list means the dataset is valid.
 */
export function validateHospitalDataset(input: unknown): string[] {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return ["Dataset must be a JSON object with meta and hospitals."];
  }

  const meta = input.meta;
  if (!isRecord(meta)) {
    errors.push("meta must be an object.");
  } else {
    if (meta.schema_version !== 1) {
      errors.push("meta.schema_version must be 1.");
    }
    if (meta.data_status !== "SAMPLE" && meta.data_status !== "VERIFIED") {
      errors.push('meta.data_status must be "SAMPLE" or "VERIFIED".');
    }
    if (typeof meta.disclaimer !== "string" || meta.disclaimer.trim().length === 0) {
      errors.push("meta.disclaimer must be a non-empty string.");
    }
    if (typeof meta.updated_at !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(meta.updated_at)) {
      errors.push("meta.updated_at must use YYYY-MM-DD.");
    }

    const area = meta.area;
    if (!isRecord(area)) {
      errors.push("meta.area must be an object.");
    } else {
      if (typeof area.name !== "string" || area.name.trim().length === 0) {
        errors.push("meta.area.name must be a non-empty string.");
      }

      const center = area.center;
      if (!isRecord(center) || !isLatitude(center.lat) || !isLongitude(center.lng)) {
        errors.push("meta.area.center must contain a valid lat and lng.");
      }

      const bounds = area.bounds;
      if (!isRecord(bounds)) {
        errors.push("meta.area.bounds must be an object.");
      } else {
        const { south, west, north, east } = bounds;
        if (!isLatitude(south) || !isLatitude(north) || !isLongitude(west) || !isLongitude(east)) {
          errors.push("meta.area.bounds must contain valid south, west, north and east values.");
        } else if (south >= north || west >= east) {
          errors.push("meta.area.bounds must satisfy south < north and west < east.");
        } else if (
          isRecord(center) &&
          isLatitude(center.lat) &&
          isLongitude(center.lng) &&
          (center.lat < south || center.lat > north || center.lng < west || center.lng > east)
        ) {
          errors.push("meta.area.center must fall inside meta.area.bounds.");
        }
      }
    }

    const demoScenario = meta.demo_scenario;
    if (!isRecord(demoScenario)) {
      errors.push("meta.demo_scenario must be an object with location and injuries.");
    } else {
      const demoLocation = demoScenario.location;
      if (
        !isRecord(demoLocation) ||
        !isLatitude(demoLocation.lat) ||
        !isLongitude(demoLocation.lng)
      ) {
        errors.push("meta.demo_scenario.location must contain a valid lat and lng.");
      } else {
        if (
          typeof demoLocation.label !== "string" ||
          demoLocation.label.trim().length === 0
        ) {
          errors.push("meta.demo_scenario.location.label must be a non-empty string.");
        }
        const bounds = isRecord(area) && isRecord(area.bounds) ? area.bounds : null;
        if (
          bounds &&
          isLatitude(bounds.south) &&
          isLatitude(bounds.north) &&
          isLongitude(bounds.west) &&
          isLongitude(bounds.east) &&
          bounds.south < bounds.north &&
          bounds.west < bounds.east &&
          (demoLocation.lat < bounds.south ||
            demoLocation.lat > bounds.north ||
            demoLocation.lng < bounds.west ||
            demoLocation.lng > bounds.east)
        ) {
          errors.push("meta.demo_scenario.location must fall inside meta.area.bounds.");
        }
      }

      const demoInjuries = demoScenario.injuries;
      if (!Array.isArray(demoInjuries) || demoInjuries.length === 0) {
        errors.push("meta.demo_scenario.injuries must be a non-empty array of injury ids.");
      } else {
        if (demoInjuries.length > MAX_SELECTED_INJURIES) {
          errors.push(
            `meta.demo_scenario.injuries must contain at most ${MAX_SELECTED_INJURIES} injury ids.`,
          );
        }
        const seenInjuries = new Set<string>();
        demoInjuries.forEach((injury, index) => {
          if (typeof injury !== "string" || !isInjuryId(injury)) {
            errors.push(`meta.demo_scenario.injuries[${index}] is not a supported injury id.`);
          } else if (seenInjuries.has(injury)) {
            errors.push(`meta.demo_scenario.injuries[${index}] "${injury}" is duplicated.`);
          } else {
            seenInjuries.add(injury);
          }
        });
      }
    }
  }

  const hospitals = input.hospitals;
  if (!Array.isArray(hospitals) || hospitals.length === 0) {
    errors.push("hospitals must be a non-empty array.");
    return errors;
  }

  const seenIds = new Set<string>();

  hospitals.forEach((item, index) => {
    const path = `hospitals[${index}]`;
    if (!isRecord(item)) {
      errors.push(`${path} must be an object.`);
      return;
    }

    if (typeof item.id !== "string" || !HOSPITAL_ID_PATTERN.test(item.id)) {
      errors.push(`${path}.id must be a lowercase slug such as "gachibowli-trauma".`);
    } else if (seenIds.has(item.id)) {
      errors.push(`${path}.id "${item.id}" is duplicated.`);
    } else {
      seenIds.add(item.id);
    }

    if (typeof item.name !== "string" || item.name.trim().length < 2) {
      errors.push(`${path}.name must be a non-empty string.`);
    }

    if (!isLatitude(item.lat)) errors.push(`${path}.lat must be a valid latitude.`);
    if (!isLongitude(item.lng)) errors.push(`${path}.lng must be a valid longitude.`);

    for (const key of ["has_ct", "has_icu", "has_blood_bank", "pm_rahat_designated"] as const) {
      if (typeof item[key] !== "boolean") {
        errors.push(`${path}.${key} must be a boolean.`);
      }
    }

    // designation_verified is optional and defaults to false.
    if (item.designation_verified !== undefined && typeof item.designation_verified !== "boolean") {
      errors.push(`${path}.designation_verified must be a boolean when present.`);
    }

    if (typeof item.capabilities_note !== "string" || item.capabilities_note.trim().length === 0) {
      errors.push(`${path}.capabilities_note must be a non-empty string.`);
    }

    if (!isTraumaLevel(item.trauma_level)) {
      errors.push(`${path}.trauma_level must be 1, 2 or 3.`);
    }
  });

  return errors;
}

export function parseHospitalDataset(input: unknown): HospitalDataset {
  const errors = validateHospitalDataset(input);
  if (errors.length > 0) {
    throw new Error(`Invalid hospital dataset:\n- ${errors.join("\n- ")}`);
  }
  const dataset = input as HospitalDataset;
  return {
    ...dataset,
    hospitals: dataset.hospitals.map((hospital) => ({
      ...hospital,
      designation_verified: hospital.designation_verified === true,
    })),
  };
}

let cachedDataset: HospitalDataset | null = null;

/** Loads and validates data/hospitals.json. Throws a descriptive error if the file is malformed. */
export function getHospitalDataset(): HospitalDataset {
  if (!cachedDataset) {
    cachedDataset = parseHospitalDataset(rawDataset);
  }
  return cachedDataset;
}

export function isSampleDataset(dataset: HospitalDataset): boolean {
  return (
    dataset.meta.data_status === "SAMPLE" ||
    dataset.hospitals.some((hospital: Hospital) => !hospital.designation_verified)
  );
}

/** Resolves the dataset's scripted demo scenario into the responder flow's shape. */
export function getDemoScenario(dataset: HospitalDataset): DemoScenario {
  const { injuries, location } = dataset.meta.demo_scenario;
  return {
    injuryIds: [...injuries],
    location: { ...location, source: "demo" },
  };
}
