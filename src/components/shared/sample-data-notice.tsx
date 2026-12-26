import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export function SampleDataNotice({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border border-warning-border bg-warning-soft px-4 py-3 text-sm leading-relaxed text-amber-950",
        className,
      )}
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
      <p>
        <span className="font-semibold">Prototype data.</span> Facility names and locations are
        real, but capability, trauma-level and PM-RAHAT designation flags are demo assumptions, not
        verified for clinical use. Capabilities not confirmed from a public source are treated as
        unavailable.
      </p>
    </div>
  );
}
