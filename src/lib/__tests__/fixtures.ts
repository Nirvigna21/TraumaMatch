import type { RouteResult } from "@/lib/types";
import type { Hospital } from "@/lib/types";
import type { HospitalRoute } from "@/lib/recommendation";

export function makeHospital(overrides: Partial<Hospital> & Pick<Hospital, "id" | "name">): Hospital {
  return {
    lat: 12.97,
    lng: 77.59,
    has_ct: true,
    has_icu: true,
    has_blood_bank: true,
    trauma_level: 1,
    pm_rahat_designated: true,
    designation_verified: true,
    capabilities_note: "Test fixture.",
    ...overrides,
  };
}

export function makeRoute(etaMinutes: number, distanceKm = etaMinutes * 0.8): RouteResult {
  return {
    from: { lat: 12.9177, lng: 77.623 },
    to: { lat: 12.93, lng: 77.62 },
    etaMinutes,
    distanceKm,
    geometry: [
      [12.9177, 77.623],
      [12.93, 77.62],
    ],
    source: "osrm",
  };
}

export function makeHospitalRoute(
  hospital: Hospital,
  etaMinutes: number,
  distanceKm = etaMinutes * 0.8,
): HospitalRoute {
  return { hospital, route: makeRoute(etaMinutes, distanceKm) };
}

export const capableDesignatedA = makeHospital({
  id: "capable-designated-a",
  name: "Capable Designated A",
  lat: 12.94,
  lng: 77.63,
});

export const capableDesignatedB = makeHospital({
  id: "capable-designated-b",
  name: "Capable Designated B",
  lat: 12.96,
  lng: 77.7,
  trauma_level: 2,
});

export const capableNotDesignated = makeHospital({
  id: "capable-not-designated",
  name: "Capable Not Designated",
  pm_rahat_designated: false,
});

export const incapable = makeHospital({
  id: "incapable",
  name: "Incapable",
  has_ct: false,
  has_icu: false,
  has_blood_bank: false,
  trauma_level: 3,
  pm_rahat_designated: false,
});

export const designatedButIncapable = makeHospital({
  id: "designated-incapable",
  name: "Designated But Incapable",
  has_ct: false,
  has_icu: true,
  has_blood_bank: true,
  trauma_level: 2,
  pm_rahat_designated: true,
});
