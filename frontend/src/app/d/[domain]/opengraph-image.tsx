import { ImageResponse } from "next/og";
import { getApiBaseUrl } from "@/lib/api";
import { TOKENS } from "@/lib/colors";
import { normalizeClientDomain } from "@/lib/domain";
import type { SummaryResponse } from "@/lib/types";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function fetchSummaryCacheOnly(host: string): Promise<SummaryResponse | null> {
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

export default async function Image({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain } = await params;
  const decoded = decodeURIComponent(domain);
  const norm = normalizeClientDomain(decoded);
  const host = norm.ok ? norm.host : decoded;

  const summary = await fetchSummaryCacheOnly(host);
  const firstYear = summary?.first_cert_year ?? summary?.first_snapshot_year ?? null;
  const nowYear = new Date().getUTCFullYear();
  const n0 = summary?.subdomains_then;
  const n1 = summary?.subdomains_now;
  const labels = summary?.stack_labels.slice(0, 4) ?? [];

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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "20px", color: TOKENS.textDim }}>
            <div
              style={{
                width: "14px",
                height: "14px",
                borderRadius: "999px",
                backgroundColor: TOKENS.signal,
              }}
            />
            <span>GHOSTTRAIL</span>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            {labels.map((label) => (
              <div
                key={label}
                style={{
                  border: `1px solid ${TOKENS.border}`,
                  backgroundColor: TOKENS.surface,
                  borderRadius: "999px",
                  padding: "6px 16px",
                  fontSize: "16px",
                  color: TOKENS.text,
                }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "58px", fontWeight: 700, color: TOKENS.text }}>{host}</div>
          {n0 !== null && n0 !== undefined && n1 !== null && n1 !== undefined ? (
            <div style={{ display: "flex", alignItems: "center", gap: "20px", fontSize: "34px" }}>
              <span style={{ color: TOKENS.relic }}>{firstYear ?? "—"}</span>
              <span style={{ color: TOKENS.textDim }}>→</span>
              <span style={{ color: TOKENS.signal }}>{nowYear}</span>
              <span style={{ color: TOKENS.text, marginLeft: "16px" }}>
                {n0} → {n1} subdomains
              </span>
            </div>
          ) : (
            <div style={{ fontSize: "28px", color: TOKENS.textDim }}>
              Public Certificate Transparency &amp; Wayback Machine trace
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", color: TOKENS.textDim }}>
          <span>Passive digital archaeology · zero login</span>
          <span style={{ color: TOKENS.relic }}>crt.sh + Wayback Machine</span>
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
