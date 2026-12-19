import type { Bucket, NonRootBucket } from "./types";

/**
 * Centralized hex palette for canvas / SVG / Edge OG rendering.
 * Must stay 1:1 with the CSS custom properties in src/app/globals.css.
 */
export const TOKENS = {
  bg: "#030305",
  surface: "#090B0F",
  surface2: "#11141B",
  border: "#1E2430",
  text: "#F2EFE9",
  textDim: "#9BA5B2",
  signal: "#22D3EE",
  relic: "#D6B27A",
  teal: "#2DD4BF",
  crimson: "#E12D4B",
  danger: "#E12D4B",
  warn: "#FBBF24",
  linkColor: "rgba(148, 163, 184, 0.20)",
  issuerColor: "#64748B",
} as const;

export const BUCKET_COLORS: Record<Bucket, string> = {
  root: "#F2EFE9",
  customer: "#2DD4BF",
  internal: "#FB923C",
  infra: "#60A5FA",
  ghost: "#C4B5FD", // Reserved exclusively for Ghost / Legacy
  other: "#94A3B8",
};

export interface BucketMeta {
  key: NonRootBucket;
  label: string;
  shortBadge: string;
  cssVar: string;
  tooltip?: string;
}

export const NON_ROOT_BUCKETS: BucketMeta[] = [
  {
    key: "customer",
    label: "Customer-Facing",
    shortBadge: "C",
    cssVar: "var(--bucket-customer)",
  },
  {
    key: "internal",
    label: "Internal / Staging",
    shortBadge: "I",
    cssVar: "var(--bucket-internal)",
  },
  {
    key: "infra",
    label: "API / Infra / Mail",
    shortBadge: "N",
    cssVar: "var(--bucket-infra)",
  },
  {
    key: "ghost",
    label: "Ghost / Legacy",
    shortBadge: "G",
    cssVar: "var(--bucket-ghost)",
    tooltip: "Seen in certificates but no longer resolves in DNS.",
  },
  {
    key: "other",
    label: "Unclassified",
    shortBadge: "O",
    cssVar: "var(--bucket-other)",
  },
];

export const CATEGORY_COLOR_VARS: Record<
  "cdn" | "server" | "hosting" | "framework" | "cms" | "platform",
  string
> = {
  cdn: "var(--signal)",
  hosting: "var(--bucket-infra)",
  platform: "var(--relic)",
  cms: "var(--bucket-customer)",
  framework: "var(--bucket-internal)",
  server: "var(--bucket-other)",
};
