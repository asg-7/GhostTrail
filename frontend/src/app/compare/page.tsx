import type { Metadata } from "next";
import { Suspense } from "react";
import { normalizeClientDomain } from "@/lib/domain";
import { CompareShell } from "@/components/compare/CompareShell";

interface ComparePageProps {
  searchParams: Promise<{ a?: string; b?: string; y?: string }>;
}

export async function generateMetadata({ searchParams }: ComparePageProps): Promise<Metadata> {
  const sp = await searchParams;
  const aNorm = sp.a ? normalizeClientDomain(sp.a) : null;
  const bNorm = sp.b ? normalizeClientDomain(sp.b) : null;
  const aHost = aNorm?.ok ? aNorm.host : null;
  const bHost = bNorm?.ok ? bNorm.host : null;

  const title =
    aHost && bHost ? `${aHost} vs ${bHost} — GhostTrail Compare` : "Compare — GhostTrail";

  return {
    title,
    description:
      aHost && bHost
        ? `Side-by-side Certificate Transparency footprint and Wayback Machine history: ${aHost} vs ${bHost}.`
        : "Compare two public domains side by side on GhostTrail.",
    openGraph: {
      title,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
    },
  };
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const sp = await searchParams;
  const aNorm = sp.a ? normalizeClientDomain(sp.a) : null;
  const bNorm = sp.b ? normalizeClientDomain(sp.b) : null;
  const parsedY = sp.y ? Number.parseInt(sp.y, 10) : NaN;

  return (
    <Suspense fallback={null}>
      <CompareShell
        initialA={aNorm?.ok ? aNorm.host : null}
        initialB={bNorm?.ok ? bNorm.host : null}
        initialYearParam={Number.isFinite(parsedY) ? parsedY : null}
      />
    </Suspense>
  );
}
