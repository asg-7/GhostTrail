"use client";

import { create } from "zustand";
import type { Bucket } from "@/lib/types";

export interface PreviewOverride {
  url: string;
  archiveUrl: string;
  path: string;
  timestamp: string;
  year: number;
}

export interface ExplorerState {
  domain: string;
  year: number | null;
  playing: boolean;
  speed: 1 | 2 | 4;
  selectedNodeId: string | null;
  hoverNodeId: string | null;
  bucketFilter: Record<Bucket, boolean>;
  showIssuers: boolean;
  showLabels: "auto" | "all" | "none";
  view: "graph" | "table";
  previewOverride: PreviewOverride | null;
  initDomain: (domain: string, initialYear: number | null) => void;
  setYear: (year: number) => void;
  setPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setSpeed: (speed: 1 | 2 | 4) => void;
  cycleSpeed: () => void;
  setSelectedNodeId: (id: string | null) => void;
  setHoverNodeId: (id: string | null) => void;
  toggleBucket: (bucket: Bucket) => void;
  setShowIssuers: (show: boolean) => void;
  setShowLabels: (mode: "auto" | "all" | "none") => void;
  setView: (view: "graph" | "table") => void;
  setPreviewOverride: (override: PreviewOverride | null) => void;
}

const DEFAULT_FILTER: Record<Bucket, boolean> = {
  root: true,
  customer: true,
  internal: true,
  infra: true,
  ghost: true,
  other: true,
};

export const useExplorerStore = create<ExplorerState>((set) => ({
  domain: "",
  year: null,
  playing: false,
  speed: 1,
  selectedNodeId: null,
  hoverNodeId: null,
  bucketFilter: { ...DEFAULT_FILTER },
  showIssuers: false,
  showLabels: "auto",
  view: "graph",
  previewOverride: null,

  initDomain: (domain, initialYear) =>
    set((state) => {
      if (state.domain === domain) {
        return state.year === null && initialYear !== null ? { year: initialYear } : state;
      }
      return {
        domain,
        year: initialYear,
        playing: false,
        selectedNodeId: null,
        hoverNodeId: null,
        bucketFilter: { ...DEFAULT_FILTER },
        showIssuers: false,
        showLabels: "auto",
        view: "graph",
        previewOverride: null,
      };
    }),

  setYear: (year) => set({ year }),
  setPlaying: (playing) => set({ playing }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setSpeed: (speed) => set({ speed }),
  cycleSpeed: () =>
    set((s) => ({ speed: s.speed === 1 ? 2 : s.speed === 2 ? 4 : 1 })),
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),
  setHoverNodeId: (hoverNodeId) => set({ hoverNodeId }),
  toggleBucket: (bucket) =>
    set((s) => ({
      bucketFilter: {
        ...s.bucketFilter,
        [bucket]: bucket === "root" ? true : !s.bucketFilter[bucket],
      },
    })),
  setShowIssuers: (showIssuers) => set({ showIssuers }),
  setShowLabels: (showLabels) => set({ showLabels }),
  setView: (view) => set({ view }),
  setPreviewOverride: (previewOverride) => set({ previewOverride }),
}));
