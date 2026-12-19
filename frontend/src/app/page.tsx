import Link from "next/link";
import { SearchBar } from "@/components/search/SearchBar";
import { ScrollFieldCanvas } from "@/components/landing/ScrollFieldCanvas";

const QUICK_STARTS = ["github.com", "vercel.com", "wikipedia.org"];

export default function LandingPage() {
  return (
    <div className="gt2-home relative">
      <ScrollFieldCanvas />
      <div className="gt2-stage-scrim" aria-hidden="true" />

      <div className="relative z-10">
        <header className="gt2-header">
          <Link href="/" className="gt2-wordmark" aria-label="GhostTrail home">
            <span className="gt2-mark" aria-hidden="true">G</span>
            <span>GhostTrail</span>
          </Link>
          <nav aria-label="Primary navigation" className="gt2-nav">
            <Link href="/compare">Compare</Link>
            <Link href="/about">Methodology</Link>
            <a href="#trace" className="gt2-nav-cta">Trace a domain</a>
          </nav>
        </header>

        <main>
          <section className="gt2-hero" id="trace">
            <div className="gt2-hero-copy">
              <h1>
                Trace the history<br />
                <em>behind a domain.</em>
              </h1>
              <p className="gt2-intro">
                Explore archived pages, historical paths, redirect chains and the public certificate
                footprint connecting a website to its past.
              </p>

              <div className="gt2-search">
                <p className="gt2-search-label">Enter a public domain</p>
                <SearchBar
                  autoFocusDesktop
                  placeholder="wikipedia.org"
                  buttonLabel="Trace domain"
                  ariaLabel="Enter a public domain to trace"
                />
                <div className="gt2-quick-starts">
                  <span>Try</span>
                  {QUICK_STARTS.map((domain) => (
                    <Link key={domain} href={`/d/${domain}`}>{domain}</Link>
                  ))}
                </div>
              </div>

              <p className="gt2-assurance">
                Public records only. No port scanning, brute-forcing or private endpoints.
              </p>
            </div>

            <aside className="gt2-ledger" aria-labelledby="gt2-ledger-title">
              <div className="gt2-ledger-heading">
                <div>
                  <h2 id="gt2-ledger-title">Three records.<br />One history.</h2>
                </div>
              </div>
              <ol className="gt2-ledger-list">
                <li>
                  <div>
                    <h3>Certificate transparency</h3>
                    <p>Public hostnames, issuers and the earliest certificate date observed for each name.</p>
                    <small>crt.sh · Certspotter</small>
                  </div>
                </li>
                <li>
                  <div>
                    <h3>Archived pages &amp; paths</h3>
                    <p>Homepage captures and historical HTML URLs preserved by the Internet Archive.</p>
                    <small>Wayback Machine CDX</small>
                  </div>
                </li>
                <li>
                  <div>
                    <h3>Present-day redirects &amp; DNS</h3>
                    <p>Public DNS answers, stack headers and traced same-domain redirect hops.</p>
                    <small>Public DNS · Ordinary HTTP</small>
                  </div>
                </li>
              </ol>
              <p className="gt2-ledger-foot">
                GhostTrail connects these public records without actively probing private endpoints.
              </p>
            </aside>
          </section>

          <section className="gt2-reading" id="how-it-works">
            <div className="gt2-reading-heading">
              <h2>Past, present,<br />and the paths in between.</h2>
            </div>
            <div className="gt2-reading-rows">
              <article>
                <span>Obsidian Brain</span>
                <h3>See the public infrastructure map</h3>
                <p>
                  Inspect hostnames grouped by role—customer-facing, infrastructure, staging and
                  non-resolving legacy names—connected directly to the origin domain.
                </p>
              </article>
              <article>
                <span>Time preview</span>
                <h3>Scrub across preserved captures</h3>
                <p>
                  Move across years with one persistent timeline. Adjacent metadata is prepared
                  ahead of time so revisiting earlier snapshots stays immediate.
                </p>
              </article>
              <article>
                <span>Redirect chains</span>
                <h3>Follow what happened to old URLs</h3>
                <p>
                  Inspect historical paths alongside ordered same-domain redirect hops, final
                  destinations and explicit notes when a boundary stops tracing.
                </p>
              </article>
            </div>
          </section>

          <section className="gt2-detail-section gt2-footprint-section" id="obsidian-brain">
            <div className="gt2-detail-copy">
              <h2>The Obsidian Brain.<br /><em>Structure without chaos.</em></h2>
              <p>
                Every subdomain rests in a deterministic cluster around the root domain rather than
                drifting on a jittering physics simulation. Select any node to inspect direct versus
                descendant-inferred evidence, or switch to Table view anytime.
              </p>
              <p className="gt2-detail-note">
                First observed means earliest certificate found in public logs—not when the domain or
                hostname was created.
              </p>
            </div>
            <div className="gt2-evidence-list" aria-label="Obsidian Brain live trace examples">
              <div>
                <div>
                  <strong>wikipedia.org</strong>
                  <p>Inspect historical snapshots, public infrastructure nodes and current headers.</p>
                </div>
                <Link href="/d/wikipedia.org" className="gt2-inline-link">Open trace</Link>
              </div>
              <div>
                <div>
                  <strong>github.com</strong>
                  <p>Compare direct root records against customer-facing and legacy host clusters.</p>
                </div>
                <Link href="/d/github.com" className="gt2-inline-link">Open trace</Link>
              </div>
              <div>
                <div>
                  <strong>github.com vs vercel.com</strong>
                  <p>Place two public domains on the same year axis side by side.</p>
                </div>
                <Link href="/compare?a=github.com&b=vercel.com" className="gt2-inline-link">
                  Compare
                </Link>
              </div>
            </div>
          </section>

          <section className="gt2-boundary-section" id="limits">
            <div>
              <h2>Useful signals.<br />Honest limits.</h2>
            </div>
            <div className="gt2-boundary-columns">
              <article>
                <h3>What the record shows</h3>
                <p>
                  Public TLS certificate hostnames, Wayback homepage captures, historical URL status
                  checks, same-domain redirect hops and selected public HTTP headers.
                </p>
              </article>
              <article>
                <h3>What it never guesses</h3>
                <p>
                  Private endpoints, unlogged wildcard hostnames, creation dates prior to public CT
                  adoption, or external destinations beyond a domain boundary.
                </p>
              </article>
            </div>
          </section>

          <section className="gt2-closing" id="closing">
            <div>
              <h2>Read the trail.<br /><em>Respect the boundary.</em></h2>
              <p>
                Start a trace or read the full methodology on source provenance, caching and
                heuristic path ordering.
              </p>
              <div className="gt2-search mt-6">
                <SearchBar
                  placeholder="wikipedia.org"
                  buttonLabel="Trace domain"
                  ariaLabel="Trace another public domain"
                />
              </div>
            </div>
            <div className="gt2-closing-links">
              <Link href="/about">Read the methodology</Link>
              <Link href="/compare?a=github.com&b=vercel.com">Compare two domains</Link>
            </div>
          </section>
        </main>

        <footer className="gt2-footer">
          <Link href="/" className="gt2-wordmark">
            <span className="gt2-mark" aria-hidden="true">G</span>
            <span>GhostTrail</span>
          </Link>
          <p>Digital archaeology from public records.</p>
          <div>
            <Link href="/compare">Compare</Link>
            <Link href="/about">Methodology</Link>
            <a href="https://github.com/asg-7/GhostTrail" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
