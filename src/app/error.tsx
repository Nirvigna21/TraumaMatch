"use client";

import { useEffect } from "react";
import Link from "next/link";
import { PhoneCall, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unexpected TraumaMatch error", error);
  }, [error]);

  return (
    <section
      aria-labelledby="error-heading"
      className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-12 sm:px-6 sm:py-16"
    >
      <span className="flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger-strong ring-1 ring-danger-border">
        <TriangleAlert className="size-7" aria-hidden="true" />
      </span>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-danger-strong sm:text-sm">
        Something went wrong
      </p>
      <h1
        id="error-heading"
        className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-4xl"
      >
        TraumaMatch hit an unexpected error
      </h1>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
        Your assessment could not be shown. Try again, or call 108 for ambulance guidance if
        someone is injured.
      </p>

      <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Button
          type="button"
          onClick={reset}
          className="min-h-14 w-full rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 sm:w-auto"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </Button>
        <a
          href="tel:108"
          className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-danger-border bg-danger-soft px-5 text-base font-semibold text-danger-strong outline-none transition-colors hover:bg-red-100 focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 sm:w-auto"
        >
          <PhoneCall className="size-4" aria-hidden="true" />
          Call 108
        </a>
        <Link
          href="/"
          className="inline-flex min-h-14 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:w-auto"
        >
          Start over
        </Link>
      </div>
    </section>
  );
}
