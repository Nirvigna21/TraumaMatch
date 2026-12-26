import type { InjuryId } from "@/config/injuries";

export type TraumaLevel = 1 | 2 | 3;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface AreaBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface Hospital {
  id: string;
  name: string;
  lat: number;
  lng: number;
  has_ct: boolean;
  has_icu: boolean;
  has_blood_bank: boolean;
  trauma_level: TraumaLevel;
  pm_rahat_designated: boolean;
  /** True only when PM-RAHAT designation has been verified against an official source. Defaults to false. */
  designation_verified: boolean;
  /** Short note on how the capability flags were set and what was treated as unavailable. */
  capabilities_note: string;
}

/** Scripted scenario stored in the hospital dataset so the pilot city can be swapped in one file. */
export interface DemoScenarioConfig {
  location: {
    lat: number;
    lng: number;
    label: string;
  };
  /** Injuries preloaded by Demo mode and used as the /simulate reference profile. */
  injuries: InjuryId[];
}

export interface HospitalDatasetMeta {
  schema_version: 1;
  data_status: "SAMPLE" | "VERIFIED";
  area: {
    name: string;
    center: LatLng;
    bounds: AreaBounds;
  };
  demo_scenario: DemoScenarioConfig;
  disclaimer: string;
  updated_at: string;
}

/** Demo scenario resolved for the responder flow (location already tagged as a demo source). */
export interface DemoScenario {
  injuryIds: InjuryId[];
  location: CrashLocation;
}

export interface HospitalDataset {
  meta: HospitalDatasetMeta;
  hospitals: Hospital[];
}

export interface CrashLocation extends LatLng {
  label?: string;
  accuracyMeters?: number;
  source: "gps" | "demo";
}

export type RouteSource = "osrm" | "estimated";

/** Coordinates are stored as [latitude, longitude] for direct use with Leaflet. */
export type RoutePoint = [number, number];

export interface RouteResult {
  from: LatLng;
  to: LatLng;
  etaMinutes: number;
  distanceKm: number;
  geometry: RoutePoint[];
  source: RouteSource;
}
