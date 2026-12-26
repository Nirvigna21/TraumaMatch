"use client";

import { useEffect, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

interface AnimatedEtaNumberProps {
  minutes: number;
}

/**
 * Counts an ETA up on first appearance. With prefers-reduced-motion it renders the
 * final value immediately. Sub-minute ETAs stay honest by displaying "<1".
 */
export function AnimatedEtaNumber({ minutes }: AnimatedEtaNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const controls = animate(0, minutes, {
      duration: 0.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (value) => setDisplay(value),
    });

    return () => controls.stop();
  }, [minutes, prefersReducedMotion]);

  if (minutes < 1) return <span className="tabular-nums">&lt;1</span>;

  // Never flash "0 min" while counting up toward an ETA of one minute or more.
  const value = prefersReducedMotion ? minutes : Math.max(1, display);
  return <span className="tabular-nums">{Math.round(value)}</span>;
}
