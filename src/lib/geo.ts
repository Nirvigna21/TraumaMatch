import {
  FALLBACK_ROAD_FACTOR,
  FALLBACK_SPEED_KMH,
} from "@/config/app";
import type { AreaBounds, LatLng, RouteResult } from "@/lib/types";

const EARTH_RADIUS_KM = 6371.0088;
const DEG_TO_RAD = Math.PI / 180;

/** Great-circle distance in kilometres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Fallback road distance: great-circle distance multiplied by a circuity factor. */
export function modeledRoadKm(a: LatLng, b: LatLng): number {
  return haversineKm(a, b) * FALLBACK_ROAD_FACTOR;
}

/** Fallback ETA in minutes at a fixed average speed. */
export function modeledEtaMinutes(a: LatLng, b: LatLng): number {
  return (modeledRoadKm(a, b) / FALLBACK_SPEED_KMH) * 60;
}

/** Distance- and speed-based estimate used whenever OSRM is unavailable. */
export function fallbackRoute(a: LatLng, b: LatLng): RouteResult {
  const distanceKm = modeledRoadKm(a, b);
  return {
    from: { lat: a.lat, lng: a.lng },
    to: { lat: b.lat, lng: b.lng },
    distanceKm,
    etaMinutes: (distanceKm / FALLBACK_SPEED_KMH) * 60,
    geometry: [
      [a.lat, a.lng],
      [b.lat, b.lng],
    ],
    source: "estimated",
  };
}

/** ETA for display on cards. Keeps very short trips honest instead of showing "0 min". */
export function formatEtaMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return "—";
  if (minutes < 1) return "<1 min";
  return `${Math.round(minutes)} min`;
}

/** Extra drive time used in comparison copy. */
export function formatDeltaMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 min";
  if (minutes < 1) return "<1 min";
  return `${Math.round(minutes)} min`;
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km) || km < 0) return "—";
  if (km < 0.1) return "<0.1 km";
  if (km >= 100) return `${Math.round(km)} km`;
  return `${km.toFixed(1)} km`;
}

export function formatCoordinate(value: LatLng): string {
  return `${value.lat.toFixed(4)}° N, ${value.lng.toFixed(4)}° E`;
}

/** True when a point is inside the bounds, optionally padded by a margin in kilometres. */
export function isWithinBounds(point: LatLng, bounds: AreaBounds, marginKm = 0): boolean {
  const latMargin = marginKm / 111.32;
  const midLatRad = (((bounds.north + bounds.south) / 2) * Math.PI) / 180;
  const lngMargin = marginKm / (111.32 * Math.max(0.2, Math.cos(midLatRad)));

  return (
    point.lat >= bounds.south - latMargin &&
    point.lat <= bounds.north + latMargin &&
    point.lng >= bounds.west - lngMargin &&
    point.lng <= bounds.east + lngMargin
  );
}
