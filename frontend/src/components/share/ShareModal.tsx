"use client";

import { useRef, useState } from "react";
import type { CertsResponse, HeadersResponse, TimelineResponse } from "@/lib/types";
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
import { useModalA11y } from "@/hooks/useModalA11y";
import { Chip } from "@/components/ui/Chip";
import { ShareCard } from "./ShareCard";

interface ShareModalProps {
  open: boolean;
  domain: string;
  year: number;
  certs?: CertsResponse;
  timeline?: TimelineResponse;
  headers?: HeadersResponse;
  onClose: () => void;
}

export function ShareModal({
  open,
  domain,
  year,
  certs,
  timeline,
  headers,
  onClose,
}: ShareModalProps) {
  const exportRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState<"landscape" | "portrait">("landscape");
  const [busy, setBusy] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  useModalA11y(open, onClose, dialogRef);

  if (!open) return null;

  const firstYear = certs?.years.first ?? timeline?.years.first ?? year;
  const filename = `ghosttrail-${domain}-${firstYear}-${year}.png`;
  const canonicalUrl = `${getCanonicalSiteUrl()}/d/${encodeURIComponent(domain)}?y=${year}`;

  const n0 = countAtYear(certs, firstYear);
  const n1 = countAtYear(certs, year);
  const shareText = `${domain}: ${formatNumber(n1)} subdomains in ${year} (first observed ${firstYear}). Traced with GhostTrail`;

  async function handleDownload() {
    if (!exportRef.current) return;
    setBusy(true);
    setShareError(null);
    try {
      const dataUrl = await renderNodeToPngDataUrl(exportRef.current);
      triggerPngDownload(dataUrl, filename);
    } catch {
      setShareError("The PNG could not be generated. Check the data and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyImage() {
    if (!exportRef.current) return;
    setBusy(true);
    setShareError(null);
    try {
      const dataUrl = await renderNodeToPngDataUrl(exportRef.current);
      await copyDataUrlImage(dataUrl);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 1800);
    } catch {
      setShareError("The image could not be copied. Try downloading the PNG instead.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    setShareError(null);
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setShareError("Clipboard access is unavailable. Copy the page URL from your browser.");
    }
  }

  async function handleNativeShare() {
    if (!navigator.share) return;
    setShareError(null);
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
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setShareError("Native sharing failed. You can still copy the link or download the PNG.");
      }
    }
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Share GhostTrail card"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 outline-none"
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
            className="inline-flex min-h-9 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer"
          >
            Close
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
                selectedYear={year}
                variant={variant}
              />
            </div>
          </div>
        </div>

        {shareError && (
          <p role="alert" className="border-l-2 border-[var(--danger)] pl-3 text-sm text-[var(--text-dim)]">
            {shareError}
          </p>
        )}

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="md" onClick={handleDownload} disabled={busy}>
            <span>{busy ? "Rendering…" : "Download PNG"}</span>
          </Button>

          {supportsClipboardImage() && (
            <Button variant="secondary" size="md" onClick={handleCopyImage} disabled={busy}>
              <span>{copiedImg ? "Copied PNG" : "Copy image"}</span>
            </Button>
          )}

          <Button variant="secondary" size="md" onClick={handleCopyLink}>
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
          selectedYear={year}
          variant={variant}
        />
      </div>
    </div>
  );
}
