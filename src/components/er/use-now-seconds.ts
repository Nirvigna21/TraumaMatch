"use client";

import { useSyncExternalStore } from "react";

function subscribeToSeconds(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 1000);

  // Background tabs throttle timers. Refresh the clock immediately when this tab
  // becomes visible again so countdowns never show a stale value on return.
  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") onChange();
  };
  const handleFocus = () => onChange();

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("focus", handleFocus);

  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("focus", handleFocus);
  };
}

/** Stable floor-to-the-second clock snapshot, so React only re-renders once per second. */
function getNowSnapshot(): number {
  return Math.floor(Date.now() / 1000) * 1000;
}

/** Server/prerender snapshot; components render a neutral placeholder until hydration. */
function getServerSnapshot(): number {
  return 0;
}

/**
 * Shared one-second clock for the ER dashboard. Passing this value down to cards keeps
 * every ETA countdown in sync and avoids one interval per card.
 */
export function useNowSeconds(): number {
  return useSyncExternalStore(subscribeToSeconds, getNowSnapshot, getServerSnapshot);
}
