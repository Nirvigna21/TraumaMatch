import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fallbackRoute,
  formatDeltaMinutes,
  formatDistanceKm,
  formatEtaMinutes,
  haversineKm,
  modeledEtaMinutes,
  modeledRoadKm,
} from "@/lib/geo";
import { clearRouteCache, getRoute, getRoutesFromOrigin } from "@/lib/routing";
import type { LatLng } from "@/lib/types";

const SILK_BOARD: LatLng = { lat: 12.9177, lng: 77.623 };
const KORAMANGALA: LatLng = { lat: 12.9352, lng: 77.6245 };

function osrmResponse(overrides: Record<string, unknown> = {}) {
  return {
    code: "Ok",
    routes: [
      {
        distance: 6400,
        duration: 900,
        geometry: {
          coordinates: [
            [77.623, 12.9177],
            [77.6235, 12.925],
            [77.6245, 12.9352],
          ],
        },
        ...overrides,
      },
    ],
  };
}

function mockFetchJson(payload: unknown, ok = true, status = 200) {
  return vi.fn(async () => ({
    ok,
    status,
    json: async () => payload,
  })) as unknown as typeof fetch;
}

describe("geo helpers", () => {
  it("computes a plausible great-circle distance", () => {
    const distance = haversineKm(SILK_BOARD, KORAMANGALA);
    expect(distance).toBeGreaterThan(1.8);
    expect(distance).toBeLessThan(2.2);
  });

  it("applies the 1.4 road factor and 40 km/h fallback speed", () => {
    const straight = haversineKm(SILK_BOARD, KORAMANGALA);
    const road = modeledRoadKm(SILK_BOARD, KORAMANGALA);
    const eta = modeledEtaMinutes(SILK_BOARD, KORAMANGALA);

    expect(road).toBeCloseTo(straight * 1.4);
    expect(eta).toBeCloseTo((road / 40) * 60);
    expect(fallbackRoute(SILK_BOARD, KORAMANGALA).source).toBe("estimated");
  });

  it("formats ETA, deltas and distances for cards", () => {
    expect(formatEtaMinutes(0.4)).toBe("<1 min");
    expect(formatEtaMinutes(12.4)).toBe("12 min");
    expect(formatDeltaMinutes(0)).toBe("0 min");
    expect(formatDeltaMinutes(0.5)).toBe("<1 min");
    expect(formatDeltaMinutes(7.2)).toBe("7 min");
    expect(formatDistanceKm(0.04)).toBe("<0.1 km");
    expect(formatDistanceKm(7.42)).toBe("7.4 km");
    expect(formatDistanceKm(123.4)).toBe("123 km");
  });
});

describe("OSRM routing with fallback", () => {
  beforeEach(() => {
    clearRouteCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses an OSRM route when available and converts [lng, lat] to [lat, lng]", async () => {
    const fetchMock = mockFetchJson(osrmResponse());
    vi.stubGlobal("fetch", fetchMock);

    const result = await getRoute(SILK_BOARD, KORAMANGALA);

    expect(result.source).toBe("osrm");
    expect(result.etaMinutes).toBeCloseTo(15);
    expect(result.distanceKm).toBeCloseTo(6.4);
    expect(result.geometry[0]).toEqual([12.9177, 77.623]);
    expect(result.geometry[2]).toEqual([12.9352, 77.6245]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const requestedUrl = String((fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(requestedUrl).toContain("router.project-osrm.org/route/v1/driving/77.623,12.9177;77.6245,12.9352");
    expect(requestedUrl).toContain("overview=full");
    expect(requestedUrl).toContain("geometries=geojson");
  });

  it("falls back to haversine x 1.4 / 40 km/h when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("network down"))));

    const result = await getRoute(SILK_BOARD, KORAMANGALA);

    expect(result.source).toBe("estimated");
    expect(result.etaMinutes).toBeCloseTo(modeledEtaMinutes(SILK_BOARD, KORAMANGALA));
    expect(result.geometry).toEqual([
      [SILK_BOARD.lat, SILK_BOARD.lng],
      [KORAMANGALA.lat, KORAMANGALA.lng],
    ]);
  });

  it("falls back on HTTP errors and malformed OSRM responses", async () => {
    vi.stubGlobal("fetch", mockFetchJson({}, false, 503));
    expect((await getRoute(SILK_BOARD, KORAMANGALA)).source).toBe("estimated");

    clearRouteCache();
    vi.stubGlobal("fetch", mockFetchJson({ code: "NoRoute", routes: [] }));
    expect((await getRoute(SILK_BOARD, KORAMANGALA)).source).toBe("estimated");

    clearRouteCache();
    vi.stubGlobal("fetch", mockFetchJson(osrmResponse({ duration: Number.NaN })));
    expect((await getRoute(SILK_BOARD, KORAMANGALA)).source).toBe("estimated");
  });

  it("keeps an OSRM estimate with straight-line geometry when geometry is missing", async () => {
    vi.stubGlobal("fetch", mockFetchJson(osrmResponse({ geometry: { coordinates: [] } })));

    const result = await getRoute(SILK_BOARD, KORAMANGALA);
    expect(result.source).toBe("osrm");
    expect(result.etaMinutes).toBeCloseTo(15);
    expect(result.geometry).toHaveLength(2);
  });

  it("caches successful routes and retries bypass cache", async () => {
    const fetchMock = mockFetchJson(osrmResponse());
    vi.stubGlobal("fetch", fetchMock);

    await getRoute(SILK_BOARD, KORAMANGALA);
    await getRoute(SILK_BOARD, KORAMANGALA);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await getRoute(SILK_BOARD, KORAMANGALA, { bypassCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not cache fallbacks, allowing a later request to succeed", async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error("offline");
    });
    vi.stubGlobal("fetch", failingFetch);
    expect((await getRoute(SILK_BOARD, KORAMANGALA)).source).toBe("estimated");

    vi.stubGlobal("fetch", mockFetchJson(osrmResponse()));
    expect((await getRoute(SILK_BOARD, KORAMANGALA)).source).toBe("osrm");
  });

  it("routes many destinations with bounded concurrency and preserves order", async () => {
    let active = 0;
    let peakActive = 0;
    const destinations: LatLng[] = Array.from({ length: 6 }, (_, index) => ({
      lat: 12.92 + index * 0.01,
      lng: 77.62 + index * 0.005,
    }));

    const fetchMock = vi.fn(async () => {
      active += 1;
      peakActive = Math.max(peakActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return { ok: true, status: 200, json: async () => osrmResponse() };
    });
    vi.stubGlobal("fetch", fetchMock);

    const results = await getRoutesFromOrigin(SILK_BOARD, destinations, {}, 2);
    expect(results).toHaveLength(6);
    expect(peakActive).toBeLessThanOrEqual(2);
    results.forEach((result, index) => {
      expect(result.to).toEqual(destinations[index]);
    });
  });
});
