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
              <span>01—03</span>
            </div>
            <ol className="gt2-ledger-list">
              <li>
                <span className="gt2-ledger-number">01</span>
                <div>
                  <h3>Certificate transparency</h3>
                  <p>Public hostnames and the first certificates observed for them.</p>
                  <small>crt.sh · Certspotter</small>
                </div>
              </li>
              <li>
                <span className="gt2-ledger-number">02</span>
                <div>
                  <h3>Archived pages</h3>
                  <p>Homepage snapshots and historical paths preserved by the Internet Archive.</p>
                  <small>Wayback Machine</small>
                </div>
              </li>
              <li>
                <span className="gt2-ledger-number">03</span>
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
              <span>01 / INFRASTRUCTURE</span>
              <h3>What names appeared?</h3>
              <p>Explore public hostnames found in certificate logs. Follow their hierarchy and see which names still resolve.</p>
            </article>
            <article>
              <span>02 / HISTORY</span>
              <h3>What did the site preserve?</h3>
              <p>Move through archived homepages and inspect paths that appeared in historical captures.</p>
            </article>
            <article>
              <span>03 / COMPARISON</span>
              <h3>How does it compare?</h3>
              <p>Place two public domains on the same timeline and compare their certificate footprints and archived histories.</p>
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
            <Link href="/about">Read the methodology <span aria-hidden="true">↗</span></Link>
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
