import Link from "next/link";
import { ArrowLeft, MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-12 sm:px-6 sm:py-16"
    >
      <span className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 ring-1 ring-slate-200">
        <MapPinOff className="size-7" aria-hidden="true" />
      </span>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600 sm:text-sm">
        Page not found
      </p>
      <h1
        id="not-found-heading"
        className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-4xl"
      >
        This page does not exist
      </h1>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
        The address may be mistyped, or the page may not be built yet. Go back to start a new
        crash assessment.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-14 items-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white outline-none transition-colors hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to TraumaMatch
      </Link>
    </section>
  );
}
