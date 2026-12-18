import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@ghosttrail.example";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="font-mono text-sm font-semibold tracking-[0.16em] text-[var(--text)] hover:text-[var(--signal)] transition-colors"
          >
            GHOSTTRAIL
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--text-dim)] hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to search
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">About GhostTrail</h1>
          <p className="text-base text-[var(--text-dim)]">
            An interactive, passive OSINT digital archaeology explorer showing how public web
            footprints and homepages evolve over time.
          </p>
        </div>

        <section className="border-t border-[var(--border)] pt-6 space-y-2">
          <h2 className="text-base font-medium">Passive-only pledge</h2>
          <p className="text-sm leading-relaxed text-[var(--text-dim)]">
            GhostTrail performs zero port scanning, zero subdomain brute-forcing, and zero probing of
            authenticated or private endpoints. Every view is built strictly from public records:
          </p>
          <ul className="list-disc pl-5 text-sm text-[var(--text-dim)] space-y-1">
            <li>
              <a
                href="https://crt.sh"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--signal)] hover:underline"
              >
                crt.sh / Certificate Transparency logs
              </a>{" "}
              (with Certspotter fallback) for historical SSL/TLS certificate hostnames.
            </li>
            <li>
              <a
                href="https://web.archive.org"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--relic)] hover:underline"
              >
                Internet Archive Wayback Machine
              </a>{" "}
              CDX index and sandboxed replay frames for archived homepages and past URLs.
            </li>
            <li>
              Public DNS (`1.1.1.1`, `8.8.8.8`) and one ordinary HTTP request for public stack/security
              headers (never returning `set-cookie` or private headers).
            </li>
          </ul>
        </section>

        <section className="border-t border-[var(--border)] pt-6 space-y-2">
          <h2 className="text-base font-medium">What &ldquo;Ghost / Legacy&rdquo; means</h2>
          <p className="text-sm leading-relaxed text-[var(--text-dim)]">
            A <span className="font-mono text-[var(--bucket-ghost)]">Ghost / Legacy</span> node is a
            subdomain that appeared in a public TLS certificate in the past, but no longer resolves
            in public DNS today (unless the domain uses wildcard DNS, in which case ghost detection
            is automatically disabled).
          </p>
        </section>

        <section className="border-t border-[var(--border)] pt-6 space-y-2">
          <h2 className="text-base font-medium">Honest limits</h2>
          <ul className="list-disc pl-5 text-sm text-[var(--text-dim)] space-y-1.5">
            <li>
              Subdomain dates reflect the <strong>first certificate seen</strong> in public CT logs —
              not necessarily when the subdomain was created.
            </li>
            <li>Certificate Transparency logs only became widespread after ~2013.</li>
            <li>Wildcard certificates (`*.example.com`) do not reveal individual hostnames beneath them.</li>
            <li>Very large domains are capped (150k cert rows / 600 drawn nodes) for responsiveness.</li>
          </ul>
        </section>

        <section className="border-t border-[var(--border)] pt-6 space-y-2 text-sm text-[var(--text-dim)]">
          <h2 className="text-base font-medium text-[var(--text)]">Contact &amp; source</h2>
          <p>
            Takedown or domain-blocklist requests:{" "}
            <a href={`mailto:${contactEmail}`} className="font-mono text-[var(--signal)] hover:underline">
              {contactEmail}
            </a>
          </p>
          <p>
            Source code:{" "}
            <a
              href="https://github.com/asg-7/GhostTrail"
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[var(--signal)] hover:underline"
            >
              github.com/asg-7/GhostTrail
            </a>
          </p>
        </section>
      </main>
    </div>
  );
}
