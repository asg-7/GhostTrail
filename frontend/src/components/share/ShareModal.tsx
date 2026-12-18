"use client";

import { useRef, useState } from "react";
import { Check, Copy, Download, Link2, Share2, X } from "lucide-react";
import type { CertsResponse, HeadersResponse, TimelineResponse } from "@/lib/types";
import type { FrozenPositionMap } from "@/components/explorer/FootprintGraph";
import { countAtYear, formatNumber } from "@/lib/shareHelpers";
import {
  buildLinkedInShareUrl,
  buildXIntentUrl,
  copyDataUrlImage,
  getCanonicalSiteUrl,
  renderNodeToPngDataUrl,
  supportsClipboardImage,
  triggerPngDownload,
} from "@/lib/share";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { ShareCard } from "./ShareCard";

interface ShareModalProps {
  open: boolean;
  domain: string;
  year: number;
  certs?: CertsResponse;
  timeline?: TimelineResponse;
  headers?: HeadersResponse;
  frozenPositions?: FrozenPositionMap;
  onClose: () => void;
}

export function ShareModal({
  open,
  domain,
  year,
  certs,
  timeline,
  headers,
  frozenPositions,
  onClose,
}: ShareModalProps) {
  const exportRef = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState<"landscape" | "portrait">("landscape");
  const [busy, setBusy] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open) return null;

  const firstYear = certs?.years.first ?? timeline?.years.first ?? year;
  const currentYear = certs?.years.last ?? timeline?.years.last ?? year;
  const filename = `ghosttrail-${domain}-${firstYear}-${currentYear}.png`;
  const canonicalUrl = `${getCanonicalSiteUrl()}/d/${encodeURIComponent(domain)}?y=${year}`;

  const n0 = countAtYear(certs, firstYear);
  const n1 = certs?.summary.total_subdomains ?? countAtYear(certs, currentYear);
  const shareText = `${domain}: ${formatNumber(n0)} subdomains → ${formatNumber(n1)} (since ${firstYear}). Traced with GhostTrail`;

  async function handleDownload() {
    if (!exportRef.current) return;
    setBusy(true);
    try {
      const dataUrl = await renderNodeToPngDataUrl(exportRef.current);
      triggerPngDownload(dataUrl, filename);
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyImage() {
    if (!exportRef.current) return;
    setBusy(true);
    try {
      const dataUrl = await renderNodeToPngDataUrl(exportRef.current);
      await copyDataUrlImage(dataUrl);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 1800);
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleNativeShare() {
    if (!navigator.share) return;
    try {
      if (exportRef.current && navigator.canShare) {
        const dataUrl = await renderNodeToPngDataUrl(exportRef.current);
        const resp = await fetch(dataUrl);
        const blob = await resp.blob();
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: `${domain} — GhostTrail`, text: shareText, url: canonicalUrl, files: [file] });
          return;
        }
      }
      await navigator.share({ title: `${domain} — GhostTrail`, text: shareText, url: canonicalUrl });
    } catch {
      // cancelled
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share GhostTrail card"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-3xl rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-medium text-[var(--text)]">Share snapshot</h2>
            <div className="flex items-center gap-1.5">
              <Chip active={variant === "landscape"} onClick={() => setVariant("landscape")}>
                Landscape 1200×630
              </Chip>
              <Chip active={variant === "portrait"} onClick={() => setVariant("portrait")}>
                Portrait 1080×1350
              </Chip>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scaled Card Preview */}
        <div className="flex max-h-[55vh] items-center justify-center overflow-auto rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] p-3">
          <div
            style={{
              width: variant === "landscape" ? "600px" : "324px",
              height: variant === "landscape" ? "315px" : "405px",
              overflow: "hidden",
              position: "relative",
            }}
          >
            <div
              style={{
                transform: variant === "landscape" ? "scale(0.5)" : "scale(0.3)",
                transformOrigin: "top left",
              }}
            >
              <ShareCard
                domain={domain}
                certs={certs}
                timeline={timeline}
                headers={headers}
                frozenPositions={frozenPositions}
                variant={variant}
              />
            </div>
          </div>
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="md" onClick={handleDownload} disabled={busy}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Rendering…" : "Download PNG"}</span>
          </Button>

          {supportsClipboardImage() && (
            <Button variant="secondary" size="md" onClick={handleCopyImage} disabled={busy}>
              {copiedImg ? <Check className="h-4 w-4 text-[var(--signal)]" /> : <Copy className="h-4 w-4" />}
              <span>{copiedImg ? "Copied PNG" : "Copy image"}</span>
            </Button>
          )}

          <Button variant="secondary" size="md" onClick={handleCopyLink}>
            {copiedLink ? <Check className="h-4 w-4 text-[var(--signal)]" /> : <Link2 className="h-4 w-4" />}
            <span>{copiedLink ? "Link copied" : "Copy link"}</span>
          </Button>

          <a
            href={buildXIntentUrl(shareText, canonicalUrl)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm text-[var(--text)] hover:border-[var(--signal)]/50"
          >
            Post to X
          </a>

          <a
            href={buildLinkedInShareUrl(canonicalUrl)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm text-[var(--text)] hover:border-[var(--signal)]/50"
          >
            Post to LinkedIn
          </a>

          {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
            <Button variant="secondary" size="md" onClick={handleNativeShare}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Share…</span>
            </Button>
          )}
        </div>
      </div>

      {/* Off-screen full-resolution export container */}
      <div
        ref={exportRef}
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0 }}
      >
        <ShareCard
          domain={domain}
          certs={certs}
          timeline={timeline}
          headers={headers}
          frozenPositions={frozenPositions}
          variant={variant}
        />
      </div>
    </div>
  );
}
