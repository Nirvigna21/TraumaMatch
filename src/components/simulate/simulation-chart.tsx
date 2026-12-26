import { BarChart3 } from "lucide-react";
import { buildTimeBuckets, type SimulationPoint } from "@/lib/simulation";

interface SimulationChartProps {
  points: readonly SimulationPoint[];
  bucketWidthMinutes?: number;
}

const CHART_BUCKET_MINUTES = 5;

export function SimulationChart({
  points,
  bucketWidthMinutes = CHART_BUCKET_MINUTES,
}: SimulationChartProps) {
  const buckets = buildTimeBuckets(points, bucketWidthMinutes);
  const maxCount = buckets.reduce(
    (largest, bucket) => Math.max(largest, bucket.baselineCount, bucket.traumaMatchCount),
    0,
  );
  const totalPoints = points.length;

  return (
    <figure className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-6">
      <figcaption>
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <BarChart3 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">
              Travel time to definitive trauma care
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
              Number of simulated crash points (of {totalPoints}) reaching a hospital able to treat
              both reference injuries, grouped in {bucketWidthMinutes}-minute buckets.
            </p>
          </div>
        </div>
      </figcaption>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-700 sm:text-sm">
        <li className="inline-flex items-center gap-2">
          <span className="size-3.5 rounded-sm bg-slate-400" aria-hidden="true" />
          Nearest-hospital routing
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="size-3.5 rounded-sm bg-safe" aria-hidden="true" />
          TraumaMatch
        </li>
      </ul>

      <div
        role="group"
        aria-label={`Grouped bar chart: travel time to definitive trauma care for ${totalPoints} crash points, in ${bucketWidthMinutes}-minute buckets. Each row lists the bucket, nearest-hospital routing count and TraumaMatch count.`}
        className="mt-5 space-y-3"
      >
        {buckets.map((bucket) => {
          const label = `${bucket.startMinutes}–${bucket.endMinutes} min`;
          const baselineWidth = maxCount > 0 ? (bucket.baselineCount / maxCount) * 100 : 0;
          const traumaMatchWidth = maxCount > 0 ? (bucket.traumaMatchCount / maxCount) * 100 : 0;

          return (
            <div
              key={bucket.startMinutes}
              className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-3"
            >
              <span className="text-xs font-medium leading-tight text-slate-600 tabular-nums sm:text-sm">
                {label}
              </span>
              <div className="space-y-1 border-l border-slate-200 pl-2.5 sm:pl-3">
                <div className="grid grid-cols-[minmax(0,1fr)_2.25rem] items-center gap-2">
                  <div className="flex h-4 items-center" aria-hidden="true">
                    {bucket.baselineCount > 0 ? (
                      <div
                        className="h-4 rounded-r-md bg-slate-400"
                        style={{ width: `${baselineWidth}%` }}
                      />
                    ) : null}
                  </div>
                  <span className="text-right text-xs font-semibold text-slate-700 tabular-nums sm:text-sm">
                    {bucket.baselineCount}
                    <span className="sr-only"> crash points with nearest-hospital routing</span>
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_2.25rem] items-center gap-2">
                  <div className="flex h-4 items-center" aria-hidden="true">
                    {bucket.traumaMatchCount > 0 ? (
                      <div
                        className="h-4 rounded-r-md bg-safe"
                        style={{ width: `${traumaMatchWidth}%` }}
                      />
                    ) : null}
                  </div>
                  <span className="text-right text-xs font-semibold text-safe-strong tabular-nums sm:text-sm">
                    {bucket.traumaMatchCount}
                    <span className="sr-only"> crash points with TraumaMatch</span>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-5 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
        Each pair of bars counts the same {totalPoints} crash points under the two strategies. A
        bucket covers times from its start minute up to (but not including) the next{" "}
        {bucketWidthMinutes}-minute mark. Bars are scaled to the tallest bucket ({maxCount} crash
        points).
      </p>
    </figure>
  );
}
