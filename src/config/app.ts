export const APP_NAME = "TraumaMatch";

export const DEFAULT_MAX_BYPASS_MINUTES = 20;
export const MIN_MAX_BYPASS_MINUTES = 0;
export const MAX_MAX_BYPASS_MINUTES = 60;

export const FALLBACK_SPEED_KMH = 40;
export const FALLBACK_ROAD_FACTOR = 1.4;

export const OSRM_BASE_URL = "https://router.project-osrm.org";
export const OSRM_TIMEOUT_MS = 3500;
export const MAX_CONCURRENT_ROUTES = 4;

/**
 * Pilot area, demo crash location and hospital list live together in data/hospitals.json
 * (meta.area, meta.demo_scenario and hospitals). Simulation settings stay here.
 */
export const SIMULATION_POINT_COUNT = 200;
export const SIMULATION_SEED = 20261226;

export const EMERGENCY_NUMBERS = {
  ambulance: "108",
  emergency: "112",
} as const;
