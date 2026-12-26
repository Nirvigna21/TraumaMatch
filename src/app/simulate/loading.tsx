import { Skeleton } from "@/components/ui/skeleton";

export default function SimulateLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 sm:pt-6"
    >
      <span className="sr-only">Loading simulation…</span>
      <div aria-hidden="true">
        <Skeleton className="h-4 w-40 rounded-md" />
        <Skeleton className="mt-3 h-8 w-full max-w-xl rounded-lg" />
        <Skeleton className="mt-3 h-4 w-full max-w-2xl rounded-md" />
        <Skeleton className="mt-2 h-4 w-2/3 max-w-xl rounded-md" />
        <Skeleton className="mt-4 h-16 w-full rounded-2xl" />
        <div className="mt-4 flex flex-wrap gap-2">
          <Skeleton className="h-8 w-40 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-8 w-52 rounded-full" />
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl sm:col-span-2 lg:col-span-1" />
        </div>
        <Skeleton className="mt-4 h-[420px] rounded-2xl sm:mt-5" />
      </div>
    </div>
  );
}
