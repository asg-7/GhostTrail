"use client";

import { useRef, useState } from "react";
import { NON_ROOT_BUCKETS } from "@/lib/colors";
import type { CertNode } from "@/lib/types";
import { Chip } from "@/components/ui/Chip";
import { useModalA11y } from "@/hooks/useModalA11y";

interface NodeDrawerProps {
  node: CertNode | null;
  onClose: () => void;
}

const BUCKET_META_MAP = Object.fromEntries(NON_ROOT_BUCKETS.map((b) => [b.key, b]));

export function NodeDrawer({ node, onClose }: NodeDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  useModalA11y(Boolean(node), onClose, dialogRef);

  if (!node) return null;

  const isGhost = node.bucket === "ghost";
  const bucketLabel =
    node.bucket === "root" ? "Root domain" : BUCKET_META_MAP[node.bucket]?.label ?? node.bucket;

  const crtshHref = node.first_cert_id
    ? `https://crt.sh/?id=${node.first_cert_id}`
    : `https://crt.sh/?q=${encodeURIComponent(node.fqdn)}`;
  const waybackHref = `https://web.archive.org/web/*/${encodeURIComponent(node.fqdn)}`;

  const dnsLabel =
    node.resolves === true
      ? "Resolves"
      : node.resolves === false
        ? "No longer resolves"
        : "Unknown";

  async function copyFqdn() {
    if (!node) return;
    try {
      await navigator.clipboard.writeText(node.fqdn);
      setCopyError(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-black/45"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      />
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Details for ${node.fqdn}`}
        tabIndex={-1}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[75vh] overflow-y-auto rounded-t-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl outline-none lg:inset-y-0 lg:left-auto lg:right-0 lg:w-96 lg:max-h-none lg:rounded-none lg:rounded-l-[var(--radius-panel)]"
      >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-mono text-base font-semibold text-[var(--text)]">
              {node.fqdn}
            </h2>
            <button
              type="button"
              onClick={copyFqdn}
              className="shrink-0 text-xs text-[var(--text-dim)] underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--signal)]"
            >
              {copied ? "Copied" : copyError ? "Copy unavailable" : "Copy hostname"}
            </button>
          </div>
          <Chip tone={isGhost ? "neutral" : "signal"}>{bucketLabel}</Chip>
          {node.evidence_origin === "descendant_inferred" && (
            <p className="max-w-[25rem] text-xs leading-relaxed text-[var(--text-dim)]">
              No certificate was recorded for this root domain. Its displayed dates are inferred
              from certificates issued to subdomains.
            </p>
          )}
          {node.bucket === "root" && node.evidence_origin === null && (
            <p className="max-w-[25rem] text-xs leading-relaxed text-[var(--text-dim)]">
              Evidence provenance is unavailable in this cached response. Refresh the trace for
              current direct-versus-inferred certificate details.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close node details"
          className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer"
        >
          Close
        </button>
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--text-dim)]">First certificate seen</dt>
          <dd className="font-mono text-[var(--relic)]">{node.first_seen}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--text-dim)]">Latest certificate expires</dt>
          <dd className="font-mono text-[var(--text)]">{node.last_not_after}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--text-dim)]">Certificates seen</dt>
          <dd className="font-mono text-[var(--text)]">{node.cert_count}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--text-dim)]">DNS status</dt>
          <dd className="font-mono text-[var(--text)]">{dnsLabel}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--text-dim)]">Relationship</dt>
          <dd className="font-mono text-[var(--text)]">
            {node.parent ? `Child of ${node.parent}` : "Origin domain"}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--text-dim)]">Provenance</dt>
          <dd className="text-right text-[var(--text)]">
            {node.evidence_origin === "descendant_inferred"
              ? "Inferred from descendant certs"
              : node.evidence_origin === "none"
                ? "No direct certificate observed"
                : node.evidence_origin === "direct"
                  ? "Direct certificate observation"
                  : "Unknown (legacy cache)"}
          </dd>
        </div>
        {node.has_wildcard_cert && (
          <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-dim)]">
            A wildcard certificate (<span className="font-mono">*.{node.fqdn}</span>) has been
            issued under this host.
          </div>
        )}
        {node.issuers.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <dt className="text-[var(--text-dim)]">Top issuers</dt>
            <dd className="flex flex-wrap gap-1.5">
              {node.issuers.map((issuer) => (
                <span
                  key={issuer}
                  className="rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-xs text-[var(--text)]"
                >
                  {issuer}
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-6 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
        <a
          href={crtshHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm text-[var(--signal)] hover:border-[var(--signal)]"
        >
          <span>View on crt.sh</span>
        </a>
        <a
          href={waybackHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm text-[var(--relic)] hover:border-[var(--relic)]"
        >
          <span>Open in Wayback</span>
        </a>
        {!isGhost && node.resolves === true && (
          <a
            href={`https://${node.fqdn}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-transparent px-3.5 text-sm text-[var(--text-dim)] hover:text-[var(--text)]"
          >
            <span>Visit live site</span>
          </a>
        )}
      </div>
      </aside>
    </>
  );
}
