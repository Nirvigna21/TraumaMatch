"use client";

import { Component, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { MapPinOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { RouteMapProps } from "@/components/map/route-map-canvas";

export type { MapPlace, RouteMapProps } from "@/components/map/route-map-canvas";

function MapLoading() {
  return (
    <div
      className="flex h-full min-h-72 w-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-5"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <Skeleton className="size-4 rounded-full bg-slate-200" />
        Loading map…
      </div>
      <div className="space-y-3" aria-hidden="true">
        <Skeleton className="h-5 w-2/3 rounded-lg bg-slate-200" />
        <Skeleton className="h-5 w-1/2 rounded-lg bg-slate-200" />
        <Skeleton className="h-24 w-full rounded-2xl bg-slate-200/80" />
      </div>
      <span className="sr-only">Loading route map</span>
    </div>
  );
}

function MapUnavailable() {
  return (
    <div
      className="flex h-full min-h-72 w-full flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center"
      role="alert"
    >
      <span className="flex size-12 items-center justify-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-200">
        <MapPinOff className="size-6" aria-hidden="true" />
      </span>
      <div>
        <p className="text-base font-semibold text-slate-900">Map could not load</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          The route distance and ETA are still shown on this page. Reload to try the map again.
        </p>
      </div>
    </div>
  );
}

interface MapErrorBoundaryProps {
  children: ReactNode;
  resetKey: string;
}

class MapErrorBoundary extends Component<MapErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(previousProps: MapErrorBoundaryProps) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown) {
    console.error("Route map failed to render", error);
  }

  render() {
    if (this.state.hasError) return <MapUnavailable />;
    return this.props.children;
  }
}

const RouteMapCanvas = dynamic(
  () => import("@/components/map/route-map-canvas").then((module) => module.RouteMapCanvas),
  {
    ssr: false,
    loading: () => <MapLoading />,
  },
);

export function RouteMap(props: RouteMapProps) {
  const resetKey = [
    props.origin.lat,
    props.origin.lng,
    props.destination?.lat ?? "none",
    props.transferTarget?.lat ?? "none",
    props.route?.source ?? "none",
  ].join(":");

  return (
    <MapErrorBoundary resetKey={resetKey}>
      <RouteMapCanvas {...props} />
    </MapErrorBoundary>
  );
}

export { MapLoading };
