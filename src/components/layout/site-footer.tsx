import { Info } from "lucide-react";
import { EMERGENCY_NUMBERS } from "@/config/app";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200/80 bg-white/60">
      <div className="mx-auto flex w-full max-w-5xl items-start gap-2.5 px-4 py-5 text-xs leading-relaxed text-slate-600 sm:px-6 sm:text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <p>
          <span className="font-semibold text-slate-800">
            Sample prototype data, not for clinical use.
          </span>{" "}
          Hospital names and locations are real, but capabilities, trauma levels, PM-RAHAT
          designations and routes in this build are illustrative demo assumptions. In a real
          emergency, call{" "}
          <a
            href={`tel:${EMERGENCY_NUMBERS.ambulance}`}
            className="font-semibold text-slate-800 underline decoration-slate-400 underline-offset-4 hover:text-slate-950"
          >
            {EMERGENCY_NUMBERS.ambulance}
          </a>{" "}
          or{" "}
          <a
            href={`tel:${EMERGENCY_NUMBERS.emergency}`}
            className="font-semibold text-slate-800 underline decoration-slate-400 underline-offset-4 hover:text-slate-950"
          >
            {EMERGENCY_NUMBERS.emergency}
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
