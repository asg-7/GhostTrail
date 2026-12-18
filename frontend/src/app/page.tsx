import Link from "next/link";
import { SearchBar } from "@/components/search/SearchBar";

const QUICK_STARTS = ["github.com", "vercel.com", "wikipedia.org"];

export default function LandingPage() {
  return (
    <div className="gt2-home">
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
            <p className="gt2-eyebrow">A field guide to the public web</p>
            <h1>Websites change.<br /><em>The record remains.</em></h1>
            <p className="gt2-intro">
              Follow the public evidence behind a domain: the hostnames its certificates revealed,
              the pages the Internet Archive preserved, and what still responds today.
            </p>

            <div className="gt2-search">
              <p className="gt2-search-label">ENTER A PUBLIC DOMAIN</p>
              <SearchBar
                autoFocusDesktop
                placeholder="example.com"
                buttonLabel="Trace domain"
                ariaLabel="Enter a public domain to trace"
              />
              <div className="gt2-quick-starts">
                <span>Try a domain</span>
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
                <p>THE EVIDENCE</p>
                <h2 id="gt2-ledger-title">Three records.<br />One history.</h2>
              </div>
            </div>
            <ol className="gt2-ledger-list">
              <li>
                <div>
                  <h3>Certificate transparency</h3>
                  <p>Public hostnames and the first certificates observed for them.</p>
                  <small>crt.sh · Certspotter</small>
                </div>
              </li>
              <li>
                <div>
                  <h3>Archived pages</h3>
                  <p>Homepage snapshots and historical paths preserved by the Internet Archive.</p>
                  <small>Wayback Machine</small>
                </div>
              </li>
              <li>
                <div>
                  <h3>Present-day responses</h3>
                  <p>Public DNS answers and limited ordinary HTTP checks.</p>
                  <small>DNS · HTTP headers</small>
                </div>
              </li>
            </ol>
            <p className="gt2-ledger-foot">GhostTrail connects these records without actively scanning a target.</p>
          </aside>
        </section>

        <section className="gt2-reading" id="how-it-works">
          <div className="gt2-reading-heading">
            <p className="gt2-eyebrow">How to read a domain</p>
            <h2>Past, present,<br />and the names in between.</h2>
          </div>
          <div className="gt2-reading-rows">
            <article>
              <span>INFRASTRUCTURE</span>
              <h3>What names appeared?</h3>
              <p>Explore public hostnames found in certificate logs. Follow their hierarchy and see which names still resolve.</p>
            </article>
            <article>
              <span>HISTORY</span>
              <h3>What did the site preserve?</h3>
              <p>Move through archived homepages and inspect paths that appeared in historical captures.</p>
            </article>
            <article>
              <span>COMPARISON</span>
              <h3>How does it compare?</h3>
              <p>Place two public domains on the same timeline and compare their certificate footprints and archived histories.</p>
            </article>
          </div>
        </section>

        <section className="gt2-explanation">
          <div>
            <p className="gt2-eyebrow">Start with the evidence</p>
            <h2>A public trail is not a complete inventory.</h2>
          </div>
          <p>
            Certificate logs reveal names that appeared in public certificates. Web archives preserve
            pages that were captured. DNS and ordinary HTTP checks show what responds now. Together
            they form a useful trail—but none of those records tells the whole story on its own.
          </p>
        </section>

        <section className="gt2-detail-section gt2-footprint-section">
          <div className="gt2-detail-copy">
            <p className="gt2-eyebrow">Certificate transparency</p>
            <h2>See the names behind a domain.</h2>
            <p>
              Certificates can reveal public hostnames that are easy to miss when looking only at a
              website's homepage. GhostTrail groups those names by likely role and lets you inspect
              each hostname's first observed certificate, issuer and current DNS response.
            </p>
            <p className="gt2-detail-note">
              First observed means first found in the available certificate records—not the date
              the hostname was created.
            </p>
          </div>
          <div className="gt2-evidence-list" aria-label="Certificate evidence fields">
            <div><span>01</span><div><strong>Hostname</strong><p>The public name included in a certificate.</p></div></div>
            <div><span>02</span><div><strong>First certificate seen</strong><p>The earliest matching record found by the sources.</p></div></div>
            <div><span>03</span><div><strong>Current DNS response</strong><p>Whether the name resolves during the check.</p></div></div>
          </div>
        </section>

        <section className="gt2-detail-section gt2-timeline-section">
          <div className="gt2-timeline-heading">
            <p className="gt2-eyebrow">A shared timeline</p>
            <h2>Move through the evidence as it appeared.</h2>
            <p>
              Step through years to see certificate names accumulate and choose an archived
              homepage capture from the same period. The year in the URL and share card follows
              the year you selected.
            </p>
          </div>
          <div className="gt2-timeline-rail" aria-label="Timeline evidence types">
            <div><span className="gt2-rail-dot gt2-rail-live" /><strong>Certificate record</strong><small>First observed</small></div>
            <div><span className="gt2-rail-dot gt2-rail-archive" /><strong>Wayback capture</strong><small>Archived snapshot</small></div>
            <div><span className="gt2-rail-dot gt2-rail-current" /><strong>Current check</strong><small>Present-day response</small></div>
          </div>
        </section>

        <section className="gt2-detail-section gt2-archive-section">
          <div className="gt2-archive-heading">
            <p className="gt2-eyebrow">Historical paths</p>
            <h2>The homepage is not the whole archive.</h2>
            <p>
              A site may change its structure while individual pages remain in the Wayback record.
              GhostTrail lists archived paths separately, so you can inspect the capture and see
              whether that exact path responds today.
            </p>
            <Link href="/about">How archive checks work</Link>
          </div>
          <div className="gt2-archive-index" aria-label="Historical path fields">
            <div><span>PATH</span><span>The exact archived URL path</span></div>
            <div><span>FIRST CAPTURE</span><span>Earliest observed Wayback date</span></div>
            <div><span>CURRENT STATE</span><span>One limited public HTTP check</span></div>
            <div><span>ACTION</span><span>Preview the capture or open Wayback</span></div>
          </div>
        </section>

        <section className="gt2-compare-section">
          <div>
            <p className="gt2-eyebrow">Compare two domains</p>
            <h2>Put two histories on the same axis.</h2>
            <p>
              Compare certificate footprints, when public hostnames first appeared, and the
              archived homepages that remain available. Both domains share one year selector.
            </p>
          </div>
          <Link href="/compare">Open domain comparison <span aria-hidden="true">→</span></Link>
        </section>

        <section className="gt2-boundary-section">
          <div>
            <p className="gt2-eyebrow">Read the evidence carefully</p>
            <h2>Useful signals.<br />Honest limits.</h2>
          </div>
          <div className="gt2-boundary-columns">
            <article>
              <h3>What the trail can show</h3>
              <p>Public certificate names, archived pages and captures, public DNS answers, and selected ordinary HTTP responses.</p>
            </article>
            <article>
              <h3>What it cannot prove</h3>
              <p>Every hostname a domain has ever used, the exact date a hostname was created, private services, or whether an unavailable page was intentionally removed.</p>
            </article>
          </div>
        </section>

        <section className="gt2-closing">
          <div>
            <p className="gt2-eyebrow">Built for curiosity, not intrusion</p>
            <h2>Read the trail.<br /><em>Respect the boundary.</em></h2>
            <p>GhostTrail uses public Certificate Transparency records, public web archives, DNS and limited ordinary HTTP requests. It does not probe ports or brute-force hidden hosts.</p>
          </div>
          <div className="gt2-closing-links">
            <Link href="/about">Read the methodology</Link>
            <Link href="/compare?a=github.com&b=vercel.com">Compare two domains <span aria-hidden="true">↗</span></Link>
          </div>
        </section>
      </main>

      <footer className="gt2-footer">
        <Link href="/" className="gt2-wordmark"><span className="gt2-mark" aria-hidden="true">G</span><span>GhostTrail</span></Link>
        <p>Digital archaeology from public records.</p>
        <div>
          <Link href="/compare">Compare</Link>
          <Link href="/about">Methodology</Link>
          <a href="https://github.com/asg-7/GhostTrail" target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </footer>
    </div>
  );
}
