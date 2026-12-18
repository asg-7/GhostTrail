"use client";

import { useState } from "react";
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

const SECURITY_HEADERS: {
  key: keyof HeadersResponse["security_headers"];
  label: string;
}[] = [
  { key: "hsts", label: "HSTS" },
  { key: "csp", label: "Content Security Policy" },
  { key: "x_frame_options", label: "X-Frame-Options" },
  { key: "x_content_type_options", label: "X-Content-Type-Options" },
  { key: "referrer_policy", label: "Referrer-Policy" },
  { key: "permissions_policy", label: "Permissions-Policy" },
];

const CATEGORY_LABELS: Record<
  "cdn" | "server" | "hosting" | "framework" | "cms" | "platform",
  string
> = {
  cdn: "CDN",
  hosting: "Hosting",
  platform: "Platform",
  cms: "CMS",
  framework: "Framework",
  server: "Server",
};

export function StackPills({ domain, data, isPending, error, onRetry }: StackPillsProps) {
  const [rawOpen, setRawOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);

  if (isPending) {
    return (
      <div aria-label="Loading stack headers" className="flex items-center gap-2 overflow-x-auto py-1">
        {Array.from({ length: 4 }, (_, idx) => (
          <Skeleton key={idx} className="h-7 w-24 shrink-0 rounded-md" />
        ))}
      </div>
    );
  }

  if (error) {
    const errMsg = error instanceof ApiClientError ? error.message : "Couldn't read headers.";
    return <Banner tone="error" message={errMsg || "Couldn't read headers."} onRetry={onRetry} />;
  }

  if (!data || !data.reachable) {
    return (
      <p className="border-t border-[var(--border)] py-3 text-xs text-[var(--text-dim)]">
        <span className="font-mono text-[var(--text)]">{domain}</span> did not respond to a plain public HTTP request.
      </p>
    );
  }

  const publicEntries = Object.entries(data.public_headers);
  const presentSecurity = SECURITY_HEADERS.filter((item) => data.security_headers[item.key]);

  return (
    <section aria-label="Public technology and header evidence" className="border-t border-[var(--border)] py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          {data.pills.length > 0 ? (
            data.pills.map((pill) => (
              <Tooltip key={pill.id} content={pill.evidence}>
                <span className="inline-flex items-baseline gap-1.5 text-xs text-[var(--text)]">
                  <span className="text-[10px] text-[var(--text-dim)]">{CATEGORY_LABELS[pill.category]}</span>
                  <span>{pill.label}</span>
                </span>
              </Tooltip>
            ))
          ) : (
            <span className="text-xs text-[var(--text-dim)]">No stack signatures detected in public headers.</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-dim)]">
          <button
            type="button"
            aria-expanded={securityOpen}
            onClick={() => setSecurityOpen((open) => !open)}
            className="underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--text)]"
          >
            Security headers {presentSecurity.length}/{SECURITY_HEADERS.length}
            <span className="ml-1">· {securityOpen ? "Hide" : "Details"}</span>
          </button>
          <span className="font-mono">
            {[data.http_version, data.response_ms !== null ? `${data.response_ms} ms` : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {publicEntries.length > 0 && (
            <button
              type="button"
              onClick={() => setRawOpen((open) => !open)}
              aria-expanded={rawOpen}
              className="underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--text)]"
            >
              {rawOpen ? "Hide public headers" : "View public headers"}
            </button>
          )}
        </div>
      </div>

      {securityOpen && (
        <div className="mt-3 grid gap-x-6 gap-y-2 border-t border-[var(--border)] pt-3 text-xs sm:grid-cols-2">
          {SECURITY_HEADERS.map((item) => {
            const present = data.security_headers[item.key];
            return (
              <div key={item.key} className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-dim)]">{item.label}</span>
                <span className={present ? "text-[var(--signal)]" : "text-[var(--text-dim)]"}>
                  {present ? "Present" : "Not detected"}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {rawOpen && publicEntries.length > 0 && (
        <div role="region" aria-label="Raw public headers" className="mt-3 border-t border-[var(--border)] pt-3">
          <div className="grid gap-1.5 font-mono text-xs sm:grid-cols-2">
            {publicEntries.map(([key, value]) => (
              <div key={key} className="min-w-0 break-all">
                <span className="text-[var(--text)]">{key}:</span>{" "}
                <span className="text-[var(--text-dim)]">{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
