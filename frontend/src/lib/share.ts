import { TOKENS } from "./colors";

export async function renderNodeToPngDataUrl(node: HTMLElement): Promise<string> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const { toPng } = await import("html-to-image");
  const opts = {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: TOKENS.bg,
  };
  // Prime fonts/styles on Safari before final capture
  await toPng(node, opts);
  return toPng(node, opts);
}

export function triggerPngDownload(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const resp = await fetch(dataUrl);
  return resp.blob();
}

export function supportsClipboardImage(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof ClipboardItem !== "undefined" &&
    typeof navigator.clipboard?.write === "function"
  );
}

export async function copyDataUrlImage(dataUrl: string): Promise<void> {
  const blob = await dataUrlToBlob(dataUrl);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

export function getCanonicalSiteUrl(): string {
  if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function buildXIntentUrl(text: string, canonicalUrl: string): string {
  const u = new URL("https://twitter.com/intent/tweet");
  u.searchParams.set("text", text);
  u.searchParams.set("url", canonicalUrl);
  return u.toString();
}

export function buildLinkedInShareUrl(canonicalUrl: string): string {
  const u = new URL("https://www.linkedin.com/sharing/share-offsite/");
  u.searchParams.set("url", canonicalUrl);
  return u.toString();
}
