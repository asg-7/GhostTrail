"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
  CURATED_COMPARISONS,
  CURATED_DOMAINS,
  DOMAIN_CATEGORIES,
  type DomainCategory,
} from "@/lib/curatedDomains";
import { useOptionalTraceTransition } from "@/components/transition/TraceTransitionProvider";

export function DomainTraceLink({
  host,
  href,
  className = "",
  children,
}: {
  host: string;
  href?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const transition = useOptionalTraceTransition();
  const hoverTimerRef = useRef<number | null>(null);
  const dest = href || `/d/${encodeURIComponent(host)}`;

  function onMouseEnter() {
    if (!transition) return;
    hoverTimerRef.current = window.setTimeout(() => {
      transition.prefetchDomain(host);
    }, 180);
  }

  function onMouseLeave() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }

  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (!transition) return;
    e.preventDefault();
    transition.startTraceTransition(host, dest);
  }

  return (
    <Link
      href={dest}
      data-cursor-context={`TRACE ${host}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
      className={className}
    >
      {children ?? host}
    </Link>
  );
}

export function CuratedDirectory() {
  const [activeCategory, setActiveCategory] = useState<DomainCategory | "all">("all");
  const transition = useOptionalTraceTransition();
  const hoverTimerRef = useRef<number | null>(null);

  const visibleDomains = useMemo(
    () =>
      activeCategory === "all"
        ? CURATED_DOMAINS
        : CURATED_DOMAINS.filter((item) => item.category === activeCategory),
    [activeCategory],
  );

  function schedulePrefetch(host: string) {
    if (!transition) return;
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      transition.prefetchDomain(host);
    }, 160);
  }

  function cancelPrefetch() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div
          role="tablist"
          aria-label="Filter public domains by sector"
          className="flex flex-wrap items-center gap-x-5 gap-y-2"
        >
          {DOMAIN_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.key;
            const count =
              cat.key === "all"
                ? CURATED_DOMAINS.length
                : CURATED_DOMAINS.filter((d) => d.category === cat.key).length;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.key)}
                className={`min-h-9 font-mono text-xs transition-colors duration-200 ${
                  active
                    ? "text-[var(--text)] underline decoration-[var(--signal)] underline-offset-8"
                    : "text-[var(--text-dim)] hover:text-[var(--text)]"
                }`}
              >
                {cat.label} <span className="text-[10px] opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
          Hover warms cache · Click opens Thinking Orb
        </span>
      </div>

      <div className="gt2-directory-grid">
        {visibleDomains.map((entry, idx) => {
          const href = `/d/${encodeURIComponent(entry.host)}`;
          return (
            <Link
              key={entry.host}
              href={href}
              data-cursor-context={`TRACE ${entry.host}`}
              onMouseEnter={() => schedulePrefetch(entry.host)}
              onMouseLeave={cancelPrefetch}
              onClick={(e) => {
                if (!transition) return;
                e.preventDefault();
                transition.startTraceTransition(entry.host, href);
              }}
              style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
              className="gt2-directory-row group"
            >
              <div>
                <strong className="font-mono text-sm font-medium text-[var(--text)] transition-colors group-hover:text-[var(--signal)]">
                  {entry.host}
                </strong>
                <p className="mt-1 text-xs text-[var(--text-dim)]">{entry.note}</p>
              </div>
              <span className="gt2-inline-link font-mono text-xs">Open trace</span>
            </Link>
          );
        })}
      </div>

      <div className="border-t border-[var(--border)] pt-5">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
          Side-by-side domain comparisons
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {CURATED_COMPARISONS.map((pair) => (
            <Link
              key={`${pair.a}-${pair.b}`}
              href={`/compare?a=${encodeURIComponent(pair.a)}&b=${encodeURIComponent(pair.b)}`}
              data-cursor-context={`COMPARE ${pair.a} VS ${pair.b}`}
              className="inline-flex min-h-9 items-center gap-2 font-mono text-xs text-[var(--relic)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:decoration-[var(--signal)]"
            >
              <span>
                {pair.a} vs {pair.b}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
