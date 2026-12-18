import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { normalizeClientDomain } from "@/lib/domain";
import { ExplorerShell } from "@/components/explorer/ExplorerShell";

interface PageProps {
  params: Promise<{ domain: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { domain } = await params;
  const decoded = decodeURIComponent(domain);
  const norm = normalizeClientDomain(decoded);
  const host = norm.ok ? norm.host : decoded;

  return {
    title: `${host} — GhostTrail`,
    description: `Explore public Certificate Transparency subdomains and Wayback Machine history for ${host}.`,
    openGraph: {
      title: `${host} — GhostTrail`,
      description: `Subdomain footprint and archived homepage history for ${host}.`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
    },
  };
}

export default async function DomainExplorerPage({ params }: PageProps) {
  const { domain } = await params;
  const decoded = decodeURIComponent(domain);
  const norm = normalizeClientDomain(decoded);

  if (!norm.ok) {
    redirect("/");
  }
  if (norm.host !== decoded) {
    redirect(`/d/${encodeURIComponent(norm.host)}`);
  }

  return (
    <Suspense fallback={null}>
      <ExplorerShell domain={norm.host} />
    </Suspense>
  );
}
