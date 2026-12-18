import Link from "next/link";
import { SearchBar } from "@/components/search/SearchBar";
import { ExampleChips } from "@/components/search/ExampleChips";
import { AmbientDots } from "@/components/landing/AmbientDots";

export default function LandingPage() {
  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      <AmbientDots />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link
          href="/"
          className="font-mono text-sm font-semibold tracking-[0.16em] text-[var(--text)] hover:text-[var(--signal)] transition-colors"
        >
          GHOSTTRAIL
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-6 text-sm text-[var(--text-dim)]">
          <Link href="/compare" className="hover:text-[var(--text)] transition-colors">
            Compare
          </Link>
          <Link href="/about" className="hover:text-[var(--text)] transition-colors">
            About
          </Link>
        </nav>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
        <section className="text-center space-y-5">
          <h1 className="text-4xl font-semibold tracking-tight text-[var(--text)] sm:text-5xl">
            See the ghost of any website.
          </h1>
          <p className="mx-auto max-w-xl text-base text-[var(--text-dim)] sm:text-lg">
            Drop in a domain. Watch its public footprint and its homepage grow up — together.
          </p>

          <div className="mx-auto max-w-xl pt-3">
            <SearchBar autoFocusDesktop placeholder="swiggy.com" buttonLabel="Trace it" />
          </div>

          <div className="pt-1">
            <ExampleChips />
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-heading"
          className="mt-16 grid gap-8 border-t border-[var(--border)] pt-8 sm:grid-cols-3"
        >
          <h2 id="how-it-works-heading" className="sr-only">
            How it works
          </h2>
          <div className="space-y-1.5">
            <div className="font-mono text-xs text-[var(--signal)]">01 · Certificates</div>
            <p className="text-sm leading-relaxed text-[var(--text-dim)]">
              Reads public Certificate Transparency logs to map subdomains and surface non-resolving
              ghost hosts.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-mono text-xs text-[var(--relic)]">02 · Time Machine</div>
            <p className="text-sm leading-relaxed text-[var(--text-dim)]">
              Scrub a shared year slider to watch archived Wayback Machine homepages and
              infrastructure evolve together.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-mono text-xs text-[var(--text)]">03 · Share</div>
            <p className="text-sm leading-relaxed text-[var(--text-dim)]">
              Export a clean Then-vs-Now snapshot card or race two rival domains side by side.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="passive-heading"
          className="mt-10 border-t border-[var(--border)] pt-6 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:gap-8"
        >
          <h2 id="passive-heading" className="shrink-0 font-mono text-xs font-medium text-[var(--text)]">
            Passive by design
          </h2>
          <p className="text-sm text-[var(--text-dim)] leading-relaxed">
            GhostTrail never port-scans, brute-forces subdomains, or probes private endpoints. It
            reads public Certificate Transparency logs, public Internet Archive captures, public DNS
            records, and one ordinary HTTP request for public headers.
          </p>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[var(--border)] py-6 text-center text-xs text-[var(--text-dim)] px-4">
        <div className="mx-auto max-w-5xl space-y-1.5">
          <p>
            Passive, public data only: Certificate Transparency logs, the Wayback Machine, and one
            ordinary HTTP request. No scanning, no brute-forcing.
          </p>
          <p>
            Certificate data: crt.sh / Certificate Transparency · Archives: Internet Archive Wayback
            Machine
          </p>
        </div>
      </footer>
    </div>
  );
}
