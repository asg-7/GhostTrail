"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Shield } from "lucide-react";
import { CATEGORY_COLOR_VARS } from "@/lib/colors";
import type { HeadersResponse } from "@/lib/types";
import { ApiClientError } from "@/lib/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tooltip } from "@/components/ui/Tooltip";
import { Banner } from "@/components/ui/Banner";

interface StackPillsProps {
  domain: string;
  data?: HeadersResponse;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
}

const SECURITY_HEADER_DOTS: {
  key: keyof HeadersResponse["security_headers"];
  label: string;
}[] = [
  { key: "hsts", label: "HSTS" },
  { key: "csp", label: "CSP" },
  { key: "x_frame_options", label: "XFO" },
  { key: "x_content_type_options", label: "nosniff" },
  { key: "referrer_policy", label: "Referrer-Policy" },
  { key: "permissions_policy", label: "Permissions-Policy" },
];

export function StackPills({
  domain,
  data,
  isPending,
  error,
  onRetry,
}: StackPillsProps) {
  const [rawOpen, setRawOpen] = useState(false);

  if (isPending) {
    return (
      <div
        aria-label="Loading stack headers"
        className="flex items-center gap-2 overflow-x-auto py-1"
      >
        {Array.from({ length: 5 }, (_, idx) => (
          <Skeleton key={idx} className="h-7 w-24 shrink-0 rounded-[var(--radius-pill)]" />
        ))}
      </div>
    );
  }

  if (error) {
    const errMsg =
      error instanceof ApiClientError ? error.message : "Couldn't read headers.";
    return (
      <Banner
        tone="error"
        message={errMsg || "Couldn't read headers."}
        onRetry={onRetry}
      />
    );
  }

  if (!data || !data.reachable) {
    return (
      <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-dim)]">
        <span className="font-mono text-[var(--text)]">{domain}</span> didn&apos;t respond to a
        plain request.
      </div>
    );
  }

  const publicEntries = Object.entries(data.public_headers);
  const presentSecCount = SECURITY_HEADER_DOTS.filter(
    (item) => data.security_headers[item.key],
  ).length;

  const categoryTag: Record<"cdn" | "server" | "hosting" | "framework" | "cms" | "platform", string> = {
    cdn: "CDN",
    hosting: "HOST",
    platform: "EDGE",
    cms: "CMS",
    framework: "FW",
    server: "SRV",
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5">
          {data.pills.length > 0 ? (
            data.pills.map((pill) => (
              <Tooltip key={pill.id} content={pill.evidence}>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                  <span
                    className="font-mono text-[10px]"
                    style={{ color: CATEGORY_COLOR_VARS[pill.category] }}
                  >
                    {categoryTag[pill.category]}
                  </span>
                  <span>{pill.label}</span>
                </span>
              </Tooltip>
            ))
          ) : (
            <span className="text-xs text-[var(--text-dim)]">
              No stack signatures detected in public headers
            </span>
          )}
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0 text-xs text-[var(--text-dim)]">
          <Tooltip content={`Security headers present (${presentSecCount}/6)`}>
            <div className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[var(--text-dim)]" aria-hidden="true" />
              <div className="flex items-center gap-1" aria-label={`Security headers present: ${presentSecCount} of 6`}>
                {SECURITY_HEADER_DOTS.map((item) => {
                  const present = data.security_headers[item.key];
                  return (
                    <span
                      key={item.key}
                      title={`${item.label}: ${present ? "present" : "missing"}`}
                      className={`h-2 w-2 rounded-full border ${
                        present
                          ? "border-[var(--signal)] bg-[var(--signal)]"
                          : "border-[var(--border)] bg-transparent"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </Tooltip>

          <span className="font-mono">
            {[data.http_version, data.response_ms !== null ? `${data.response_ms} ms` : null]
              .filter(Boolean)
              .join(" · ")}
          </span>

          {publicEntries.length > 0 && (
            <button
              type="button"
              onClick={() => setRawOpen((o) => !o)}
              aria-expanded={rawOpen}
              className="inline-flex min-h-8 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs text-[var(--text)] hover:border-[var(--signal)]/50 cursor-pointer"
            >
              <span>Raw public headers</span>
              {rawOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {rawOpen && publicEntries.length > 0 && (
        <div
          role="region"
          aria-label="Raw public headers"
          className="mt-2 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-3"
        >
          <div className="grid gap-1.5 font-mono text-xs sm:grid-cols-2">
            {publicEntries.map(([k, v]) => (
              <div key={k} className="truncate">
                <span className="text-[var(--signal)]">{k}:</span>{" "}
                <span className="text-[var(--text-dim)]">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
