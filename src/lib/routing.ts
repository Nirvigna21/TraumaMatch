import {
  MAX_CONCURRENT_ROUTES,
  OSRM_BASE_URL,
  OSRM_TIMEOUT_MS,
} from "@/config/app";
import { fallbackRoute } from "@/lib/geo";
import type { LatLng, RoutePoint, RouteResult } from "@/lib/types";

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry?: {
    coordinates?: [number, number][];
  };
}

interface OsrmResponse {
  code?: string;
  routes?: OsrmRoute[];
}

export interface RouteOptions {
  /** Skip the in-memory cache and in-flight de-duplication, used by explicit retries. */
  bypassCache?: boolean;
  timeoutMs?: number;
}

const routeCache = new Map<string, RouteResult>();
const inFlight = new Map<string, Promise<RouteResult>>();

function coordinateKey(point: LatLng): string {
  return `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`;
}

function cacheKey(origin: LatLng, destination: LatLng): string {
  return `${coordinateKey(origin)}->${coordinateKey(destination)}`;
}

function isValidCoordinatePair(pair: unknown): pair is [number, number] {
  return (
    Array.isArray(pair) &&
    pair.length >= 2 &&
    typeof pair[0] === "number" &&
    Number.isFinite(pair[0]) &&
    typeof pair[1] === "number" &&
    Number.isFinite(pair[1])
  );
}

function parseOsrmRoute(
  data: OsrmResponse,
  origin: LatLng,
  destination: LatLng,
): RouteResult {
  if (data.code !== "Ok" || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error("OSRM returned no route.");
  }

  const route = data.routes[0];
  if (
    typeof route.distance !== "number" ||
    !Number.isFinite(route.distance) ||
    route.distance < 0 ||
    typeof route.duration !== "number" ||
    !Number.isFinite(route.duration) ||
    route.duration < 0
  ) {
    throw new Error("OSRM returned an invalid route.");
  }

  const rawCoordinates = route.geometry?.coordinates;
  const geometry: RoutePoint[] = Array.isArray(rawCoordinates)
    ? rawCoordinates
        .filter(isValidCoordinatePair)
        .map(([lng, lat]) => [lat, lng] as RoutePoint)
    : [];

  // A usable road route needs at least a start and end point. Otherwise keep the
  // OSRM estimate but draw an honest straight-line approximation.
  const finalGeometry: RoutePoint[] =
    geometry.length >= 2
      ? geometry
      : [
          [origin.lat, origin.lng],
          [destination.lat, destination.lng],
        ];

  return {
    from: { lat: origin.lat, lng: origin.lng },
    to: { lat: destination.lat, lng: destination.lng },
    distanceKm: route.distance / 1000,
    etaMinutes: route.duration / 60,
    geometry: finalGeometry,
    source: "osrm",
  };
}

async function requestOsrmRoute(
  origin: LatLng,
  destination: LatLng,
  timeoutMs: number,
): Promise<RouteResult> {
  if (typeof fetch !== "function") {
    throw new Error("Fetch is not available in this environment.");
  }

  const coordinates = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
  const params = new URLSearchParams({
    overview: "full",
    geometries: "geojson",
    steps: "false",
    alternatives: "false",
  });
  const url = `${OSRM_BASE_URL}/route/v1/driving/${coordinates}?${params.toString()}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`OSRM request failed with status ${response.status}.`);
    }

    const data = (await response.json()) as OsrmResponse;
    return parseOsrmRoute(data, origin, destination);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Returns a driving route from origin to destination.
 * OSRM is tried first; any failure (network, timeout, bad response) falls back to
 * haversine distance x 1.4 at 40 km/h with a straight-line geometry.
 * This function never rejects for routing failures.
 */
export async function getRoute(
  origin: LatLng,
  destination: LatLng,
  options: RouteOptions = {},
): Promise<RouteResult> {
  const key = cacheKey(origin, destination);

  if (!options.bypassCache) {
    const cached = routeCache.get(key);
    if (cached) return cached;

    const pending = inFlight.get(key);
    if (pending) return pending;
  }

  const timeoutMs = options.timeoutMs ?? OSRM_TIMEOUT_MS;

  const request = requestOsrmRoute(origin, destination, timeoutMs)
    .then((result) => {
      routeCache.set(key, result);
      return result;
    })
    .catch(() => fallbackRoute(origin, destination))
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, request);
  return request;
}

/** Routes from one origin to many destinations with bounded concurrency, preserving order. */
export async function getRoutesFromOrigin(
  origin: LatLng,
  destinations: readonly LatLng[],
  options: RouteOptions = {},
  concurrency = MAX_CONCURRENT_ROUTES,
): Promise<RouteResult[]> {
  const results = new Array<RouteResult>(destinations.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, destinations.length));

  async function worker(): Promise<void> {
    while (nextIndex < destinations.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await getRoute(origin, destinations[currentIndex], options);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

/** Test/debug helper; not used in normal app flow. */
export function clearRouteCache(): void {
  routeCache.clear();
  inFlight.clear();
}
