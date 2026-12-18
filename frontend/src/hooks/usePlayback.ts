"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "./useReducedMotion";

interface UsePlaybackOpts {
  playing: boolean;
  speed: 1 | 2 | 4;
  year: number | null;
  minYear: number | null;
  maxYear: number | null;
  onStep: (nextYear: number) => void;
  onStop: () => void;
}

export function usePlayback({
  playing,
  speed,
  year,
  minYear,
  maxYear,
  onStep,
  onStop,
}: UsePlaybackOpts) {
  const reducedMotion = useReducedMotion();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!playing || reducedMotion) {
      if (playing && reducedMotion) onStop();
      return;
    }
    if (year === null || minYear === null || maxYear === null) return;
    if (year >= maxYear) {
      onStop();
      return;
    }

    const delayMs = Math.round(1400 / speed);
    timerRef.current = setTimeout(() => {
      const next = Math.min(maxYear, year + 1);
      onStep(next);
      if (next >= maxYear) {
        onStop();
      }
    }, delayMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, speed, year, minYear, maxYear, onStep, onStop, reducedMotion]);
}
