import Link from "next/link";
import { DomainTraceLink } from "./CuratedDirectory";

const EXAMPLES = [
  "github.com",
  "vercel.com",
  "wikipedia.org",
  "openai.com",
  "cloudflare.com",
  "stripe.com",
  "swiggy.com",
  "zomato.com",
  "nytimes.com",
  "archive.org",
];

export function ExampleChips() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="text-xs text-[var(--text-dim)]">Try:</span>
      {EXAMPLES.map((domain) => (
        <DomainTraceLink
          key={domain}
          host={domain}
          className="inline-flex min-h-9 items-center rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-xs text-[var(--text)] transition-colors duration-[var(--dur-hover)] hover:border-[var(--signal)] hover:text-[var(--signal)]"
        >
          {domain}
        </DomainTraceLink>
      ))}
      <Link
        href="/compare?a=swiggy.com&b=zomato.com"
        data-cursor-context="COMPARE RIVAL FOOTPRINTS"
        className="inline-flex min-h-9 items-center rounded-[var(--radius-pill)] border border-[var(--relic)]/40 bg-[var(--relic)]/10 px-3 py-1 text-xs font-medium text-[var(--relic)] transition-colors duration-[var(--dur-hover)] hover:border-[var(--relic)]"
      >
        Compare swiggy.com vs zomato.com
      </Link>
    </div>
  );
}
