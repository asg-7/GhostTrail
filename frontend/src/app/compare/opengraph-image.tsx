import { ImageResponse } from "next/og";
import { getApiBaseUrl } from "@/lib/api";
import { TOKENS } from "@/lib/colors";
import { normalizeClientDomain } from "@/lib/domain";
import type { SummaryResponse } from "@/lib/types";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function fetchSummary(host: string | null): Promise<SummaryResponse | null> {
  if (!host) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(
      `${getApiBaseUrl()}/api/summary?domain=${encodeURIComponent(host)}`,
      { signal: controller.signal, headers: { Accept: "application/json" } },
    );
    if (!resp.ok) return null;
    return (await resp.json()) as SummaryResponse;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function CompareOgImage({
  searchParams,
}: {
  searchParams?: Promise<{ a?: string; b?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const aNorm = sp.a ? normalizeClientDomain(sp.a) : null;
  const bNorm = sp.b ? normalizeClientDomain(sp.b) : null;
  const hostA = aNorm?.ok ? aNorm.host : null;
  const hostB = bNorm?.ok ? bNorm.host : null;

  const [sumA, sumB] = await Promise.all([fetchSummary(hostA), fetchSummary(hostB)]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          backgroundColor: TOKENS.bg,
          color: TOKENS.text,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          border: `1px solid ${TOKENS.border}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "20px", color: TOKENS.textDim }}>
          <div style={{ width: "14px", height: "14px", borderRadius: "999px", backgroundColor: TOKENS.signal }} />
          <span>GHOSTTRAIL · RIVAL COMPARE</span>
        </div>

        {hostA && hostB ? (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <span style={{ fontSize: "46px", fontWeight: 700, color: TOKENS.signal }}>{hostA}</span>
              <span style={{ fontSize: "26px", color: TOKENS.text }}>
                {sumA?.subdomains_now !== null && sumA?.subdomains_now !== undefined
                  ? `${sumA.subdomains_now} subdomains`
                  : "Public footprint"}
              </span>
            </div>

            <span style={{ fontSize: "30px", color: TOKENS.textDim }}>vs</span>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", alignItems: "flex-end" }}>
              <span style={{ fontSize: "46px", fontWeight: 700, color: TOKENS.relic }}>{hostB}</span>
              <span style={{ fontSize: "26px", color: TOKENS.text }}>
                {sumB?.subdomains_now !== null && sumB?.subdomains_now !== undefined
                  ? `${sumB.subdomains_now} subdomains`
                  : "Public footprint"}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: "42px", fontWeight: 600 }}>
            Side-by-side domain footprint race
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", color: TOKENS.textDim }}>
          <span>Passive digital archaeology · zero login</span>
          <span>crt.sh + Wayback Machine</span>
        </div>
      </div>
    ),
    {
      ...size,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
