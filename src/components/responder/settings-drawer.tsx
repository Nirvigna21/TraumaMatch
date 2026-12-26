"use client";

import { Dialog } from "@base-ui/react/dialog";
import { SlidersHorizontal, X } from "lucide-react";
import { BypassCapControl } from "@/components/shared/bypass-cap-control";

interface SettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  maxBypassMinutes: number;
  onMaxBypassMinutesChange: (next: number) => void;
}

export function SettingsDrawer({
  open,
  onOpenChange,
  maxBypassMinutes,
  onMaxBypassMinutesChange,
}: SettingsDrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl outline-none transition-transform duration-300 ease-out data-ending-style:translate-x-full data-starting-style:translate-x-full">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-safe-strong">
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                Responder settings
              </p>
              <Dialog.Title className="mt-1.5 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
                Bypass cap
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Choose how many extra minutes TraumaMatch may trade to reach a hospital that can
                treat the injuries and is PM-RAHAT designated.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close settings"
              className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            <BypassCapControl
              value={maxBypassMinutes}
              onChange={onMaxBypassMinutesChange}
              idPrefix="drawer-bypass"
            />
            <p className="mt-4 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Changing this re-runs the current recommendation immediately. Re-used roads keep
              their already-fetched route times.
            </p>
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <Dialog.Close className="inline-flex min-h-14 w-full items-center justify-center rounded-xl bg-slate-900 px-5 text-base font-semibold text-white outline-none transition-colors hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2">
              Done
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
