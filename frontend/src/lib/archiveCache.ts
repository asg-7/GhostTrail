export type ArchiveLoadState = "idle" | "prepared" | "loaded" | "timeout";

export interface ArchiveCacheEntry {
  replayUrl: string;
  archiveUrl: string;
  year: number | null;
  status: ArchiveLoadState;
  preparedAt: number;
  loadedAt?: number;
}

const DEFAULT_MAX_ENTRIES = 24;
const PREFETCH_LINK_ATTR = "data-gt-archive-prefetch";
const MAX_ACTIVE_PREFETCH_LINKS = 2;

/**
 * Bounded LRU cache for timeline snapshot preparation and previously loaded
 * Wayback replay states. Prevents repeated reload prompts when revisiting dates.
 */
export class BoundedArchiveCache {
  private readonly entries = new Map<string, ArchiveCacheEntry>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
  }

  get(replayUrl: string): ArchiveCacheEntry | undefined {
    const existing = this.entries.get(replayUrl);
    if (!existing) return undefined;
    // Refresh recency in insertion order
    this.entries.delete(replayUrl);
    this.entries.set(replayUrl, existing);
    return existing;
  }

  hasLoaded(replayUrl: string | null | undefined): boolean {
    if (!replayUrl) return false;
    return this.get(replayUrl)?.status === "loaded";
  }

  isPrepared(replayUrl: string | null | undefined): boolean {
    if (!replayUrl) return false;
    const status = this.get(replayUrl)?.status;
    return status === "prepared" || status === "loaded";
  }

  set(entry: ArchiveCacheEntry): ArchiveCacheEntry {
    if (this.entries.has(entry.replayUrl)) {
      this.entries.delete(entry.replayUrl);
    }
    this.entries.set(entry.replayUrl, entry);
    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      } else {
        break;
      }
    }
    return entry;
  }

  markPrepared(replayUrl: string, archiveUrl: string, year: number | null): ArchiveCacheEntry {
    const existing = this.get(replayUrl);
    if (existing && existing.status === "loaded") {
      return existing;
    }
    return this.set({
      replayUrl,
      archiveUrl,
      year,
      status: "prepared",
      preparedAt: existing?.preparedAt ?? Date.now(),
      loadedAt: existing?.loadedAt,
    });
  }

  markLoaded(replayUrl: string, archiveUrl: string, year: number | null): ArchiveCacheEntry {
    const existing = this.get(replayUrl);
    const now = Date.now();
    return this.set({
      replayUrl,
      archiveUrl,
      year,
      status: "loaded",
      preparedAt: existing?.preparedAt ?? now,
      loadedAt: now,
    });
  }

  markTimedOut(replayUrl: string, archiveUrl: string, year: number | null): ArchiveCacheEntry {
    const existing = this.get(replayUrl);
    if (existing && existing.status === "loaded") {
      return existing;
    }
    return this.set({
      replayUrl,
      archiveUrl,
      year,
      status: "timeout",
      preparedAt: existing?.preparedAt ?? Date.now(),
    });
  }

  size(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }
}

export const archiveCache = new BoundedArchiveCache();

/**
 * Prepare immediate adjacent snapshots via lightweight document prefetch hints
 * (bounded to at most 2 adjacent items, never creating hidden iframes).
 */
export function prepareAdjacentSnapshots(
  targets: { replayUrl: string; archiveUrl: string; year: number | null }[],
): void {
  const limited = targets.slice(0, MAX_ACTIVE_PREFETCH_LINKS);
  for (const item of limited) {
    archiveCache.markPrepared(item.replayUrl, item.archiveUrl, item.year);
  }

  if (typeof document === "undefined" || !document.head) return;

  const desired = new Set(limited.map((t) => t.replayUrl));
  const existingLinks = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(`link[${PREFETCH_LINK_ATTR}]`),
  );

  for (const link of existingLinks) {
    if (!desired.has(link.href)) {
      link.remove();
    } else {
      desired.delete(link.href);
    }
  }

  for (const url of desired) {
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.as = "document";
    link.href = url;
    link.setAttribute(PREFETCH_LINK_ATTR, "1");
    document.head.appendChild(link);
  }
}
