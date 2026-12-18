"use client";

import { create } from "zustand";

interface CompareState {
  pairKey: string;
  year: number | null;
  playing: boolean;
  speed: 1 | 2 | 4;
  logScale: boolean;
  mobilePreviewTab: "a" | "b";
  initPair: (pairKey: string, initialYear: number | null) => void;
  setYear: (year: number) => void;
  setPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  cycleSpeed: () => void;
  setLogScale: (logScale: boolean) => void;
  setMobilePreviewTab: (tab: "a" | "b") => void;
}

export const useCompareStore = create<CompareState>((set) => ({
  pairKey: "",
  year: null,
  playing: false,
  speed: 1,
  logScale: false,
  mobilePreviewTab: "a",

  initPair: (pairKey, initialYear) =>
    set((s) => {
      if (s.pairKey === pairKey) {
        return s.year === null && initialYear !== null ? { year: initialYear } : s;
      }
      return {
        pairKey,
        year: initialYear,
        playing: false,
        mobilePreviewTab: "a",
      };
    }),

  setYear: (year) => set({ year }),
  setPlaying: (playing) => set({ playing }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  cycleSpeed: () =>
    set((s) => ({ speed: s.speed === 1 ? 2 : s.speed === 2 ? 4 : 1 })),
  setLogScale: (logScale) => set({ logScale }),
  setMobilePreviewTab: (mobilePreviewTab) => set({ mobilePreviewTab }),
}));
