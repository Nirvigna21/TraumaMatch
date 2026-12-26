import Link from "next/link";
import { PhoneCall, Siren } from "lucide-react";
import { DesktopNav } from "@/components/layout/primary-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-14 shrink-0 items-center gap-2.5 rounded-xl pr-2 text-slate-900 outline-none transition-colors hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="TraumaMatch home"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-danger-strong text-white shadow-sm">
            <Siren className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight sm:text-xl">TraumaMatch</span>
        </Link>

        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <DesktopNav />
          <a
            href="tel:108"
            className="inline-flex min-h-14 shrink-0 items-center gap-2 rounded-xl border border-danger-border bg-danger-soft px-4 text-sm font-semibold text-danger-strong outline-none transition-colors hover:bg-red-100 focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 sm:text-base"
            aria-label="Call ambulance 108"
          >
            <PhoneCall className="size-4" aria-hidden="true" />
            <span>Call 108</span>
          </a>
        </div>
      </div>
    </header>
  );
}
