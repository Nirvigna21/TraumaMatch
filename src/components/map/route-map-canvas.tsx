"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { latLngBounds, type LatLngTuple } from "leaflet";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { AlertTriangle } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { RouteResult } from "@/lib/types";

export interface MapPlace {
  lat: number;
  lng: number;
  label: string;
}

export interface RouteMapProps {
  origin: MapPlace;
  /** Immediate destination (direct recommendation or nearest hospital for stabilisation). */
  destination: MapPlace | null;
  /** Nearest hospital when it is not the immediate destination. */
  nearestNotChosen: MapPlace | null;
  /** Capable designated hospital alerted for transfer in stabilise-and-transfer mode. */
  transferTarget: MapPlace | null;
  route: RouteResult | null;
  transferLeg: RouteResult | null;
  ariaLabel: string;
}

const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

function toTuple(place: MapPlace): LatLngTuple {
  return [place.lat, place.lng];
}

function FitRouteBounds({
  points,
  animate,
}: {
  points: LatLngTuple[];
  animate: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    const bounds = latLngBounds(points);
    map.fitBounds(bounds, {
      padding: [36, 36],
      maxZoom: 14,
      animate,
      duration: animate ? 0.5 : 0,
    });
  }, [animate, map, points]);

  return null;
}

export function RouteMapCanvas({
  origin,
  destination,
  nearestNotChosen,
  transferTarget,
  route,
  transferLeg,
  ariaLabel,
}: RouteMapProps) {
  const reduceMotion = useReducedMotion();
  const animate = !reduceMotion;
  const [tileErrors, setTileErrors] = useState(0);

  const boundsPoints = useMemo<LatLngTuple[]>(() => {
    const points: LatLngTuple[] = [toTuple(origin)];
    if (destination) points.push(toTuple(destination));
    if (nearestNotChosen) points.push(toTuple(nearestNotChosen));
    if (transferTarget) points.push(toTuple(transferTarget));
    if (route) {
      for (const point of route.geometry) points.push(point);
    }
    if (transferLeg) {
      for (const point of transferLeg.geometry) points.push(point);
    }
    return points;
  }, [destination, nearestNotChosen, origin, route, transferLeg, transferTarget]);

  const mainRouteIsApproximate = route?.source === "estimated";

  return (
    <div
      className="relative isolate h-full w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
      role="region"
      aria-label={ariaLabel}
    >
      <MapContainer
        center={toTuple(origin)}
        zoom={12}
        minZoom={9}
        maxZoom={18}
        scrollWheelZoom={false}
        zoomControl={false}
        className="h-full w-full"
      >
        <TileLayer
          url={OSM_TILE_URL}
          attribution={OSM_ATTRIBUTION}
          maxZoom={19}
          eventHandlers={{
            tileerror: () => setTileErrors((count) => Math.min(count + 1, 8)),
          }}
        />

        <FitRouteBounds points={boundsPoints} animate={animate} />

        {route ? (
          <Polyline
            positions={route.geometry}
            pathOptions={{
              color: "#0f766e",
              weight: 5,
              opacity: 0.86,
              dashArray: mainRouteIsApproximate ? "8 10" : undefined,
              lineCap: "round",
              lineJoin: "round",
            }}
          />
        ) : null}

        {transferLeg && destination && transferTarget ? (
          <Polyline
            positions={transferLeg.geometry}
            pathOptions={{
              color: "#0f766e",
              weight: 4,
              opacity: 0.9,
              dashArray: "4 10",
              lineCap: "round",
              lineJoin: "round",
            }}
          />
        ) : null}

        {nearestNotChosen ? (
          <CircleMarker
            center={toTuple(nearestNotChosen)}
            radius={7}
            pathOptions={{
              color: "#ffffff",
              weight: 2.5,
              fillColor: "#d97706",
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              Nearest: {nearestNotChosen.label}
            </Tooltip>
          </CircleMarker>
        ) : null}

        {transferTarget ? (
          <CircleMarker
            center={toTuple(transferTarget)}
            radius={9}
            pathOptions={{
              color: "#0f766e",
              weight: 4,
              fillColor: "#ffffff",
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]}>
              Transfer hospital: {transferTarget.label}
            </Tooltip>
          </CircleMarker>
        ) : null}

        {destination ? (
          <CircleMarker
            center={toTuple(destination)}
            radius={10}
            pathOptions={{
              color: "#ffffff",
              weight: 3,
              fillColor: "#0f766e",
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]}>
              Go here: {destination.label}
            </Tooltip>
          </CircleMarker>
        ) : null}

        <CircleMarker
          center={toTuple(origin)}
          radius={9}
          pathOptions={{
            color: "#ffffff",
            weight: 3,
            fillColor: "#dc2626",
            fillOpacity: 1,
          }}
        >
          <Tooltip direction="top" offset={[0, -8]}>
            Crash location: {origin.label}
          </Tooltip>
        </CircleMarker>
      </MapContainer>

      {tileErrors >= 3 ? (
        <div className="pointer-events-none absolute left-3 top-3 z-[500] flex max-w-[calc(100%-1.5rem)] items-start gap-2 rounded-xl border border-warning-border bg-warning-soft/95 px-3 py-2 text-xs font-medium leading-snug text-amber-950 shadow-sm">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          Map tiles could not load. The route line and markers are still shown.
        </div>
      ) : null}
    </div>
  );
}
