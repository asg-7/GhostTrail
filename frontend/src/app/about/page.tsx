import Link from "next/link";

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function AboutPage() {
  return (
    <div className="gt2-home gt2-about">
      <header className="gt2-header">
        <Link href="/" className="gt2-wordmark" aria-label="GhostTrail home">
          <span className="gt2-mark" aria-hidden="true">G</span>
          <span>GhostTrail</span>
        </Link>
        <nav aria-label="Primary navigation" className="gt2-nav">
          <Link href="/compare">Compare</Link>
          <Link href="/">Trace a domain</Link>
        </nav>
      </header>

      <main className="gt2-about-main">
        <div className="gt2-about-intro">
          <p className="gt2-eyebrow">Methodology & limits</p>
          <h1>Public evidence.<br /><em>Clearly bounded.</em></h1>
          <p>
            GhostTrail is a digital-archaeology explorer. It connects public certificate records,
            archived pages and present-day DNS/HTTP responses into one view of a domain's history.
          </p>
        </div>

        <section className="gt2-about-section">
          <div>
            <p className="gt2-eyebrow">01 / SOURCES</p>
            <h2>Where the evidence comes from</h2>
          </div>
          <div className="gt2-about-copy">
            <article>
              <h3>Certificate Transparency</h3>
              <p>
                Public certificate records are retrieved from crt.sh, with Certspotter used as a
                fallback where needed. These records can reveal hostnames included in certificates
                and the earliest certificate date GhostTrail observed for each name.
              </p>
              <a href="https://crt.sh" target="_blank" rel="noreferrer">crt.sh</a>
            </article>
            <article>
              <h3>Internet Archive</h3>
              <p>
                Wayback CDX records provide archived homepage captures and historical HTML paths.
                Replay is loaded on demand in a sandboxed frame; it is not fetched automatically
                while the rest of the explorer loads.
              </p>
              <a href="https://web.archive.org" target="_blank" rel="noreferrer">Wayback Machine</a>
            </article>
            <article>
              <h3>Public DNS and ordinary HTTP</h3>
              <p>
                DNS checks use public resolvers. GhostTrail also makes limited ordinary HTTP
                requests for the root site's public headers and to check a capped set of historical
                paths. These are not port scans or attempts to discover private services.
              </p>
            </article>
          </div>
        </section>

        <section className="gt2-about-section">
          <div>
            <p className="gt2-eyebrow">02 / BOUNDARIES</p>
            <h2>What GhostTrail does not do</h2>
          </div>
          <div className="gt2-about-copy">
            <p>
              No port scanning. No subdomain brute-forcing. No credential guessing. No probing of
              authenticated or private endpoints. No collection of private headers such as
              set-cookie. The explorer is built from already-public records and a small number of
              ordinary public DNS/HTTP checks.
            </p>
            <p>
              Historical page checks are limited to a selected set of archived paths. A response
              can vary by network, region, access policy or the site's current configuration.
            </p>
          </div>
        </section>

        <section className="gt2-about-section">
          <div>
            <p className="gt2-eyebrow">03 / INTERPRETATION</p>
            <h2>How to read the results</h2>
          </div>
          <div className="gt2-about-copy">
            <article>
              <h3>First certificate seen is not creation date</h3>
              <p>
                A hostname's date means the earliest public certificate record GhostTrail observed.
                The hostname may have existed earlier. Certificate Transparency logs only became
                widely available after 2013.
              </p>
            </article>
            <article>
              <h3>Wildcard certificates hide individual names</h3>
              <p>
                A certificate for *.example.com does not identify every hostname beneath that
                wildcard. GhostTrail cannot infer names that are not present in public records.
              </p>
            </article>
            <article>
              <h3>Some root dates are inferred</h3>
              <p>
                If no certificate is recorded for the root domain itself, GhostTrail may show a
                date range inferred from its subdomain certificates. The explorer marks this as
                inferred evidence rather than a direct root-domain certificate.
              </p>
            </article>
            <article>
              <h3>Large results are capped</h3>
              <p>
                The service limits the number of certificate rows and rendered nodes for
                responsiveness. An omitted count means the visible map is not the complete list;
                table view and response metadata explain what is included.
              </p>
            </article>
          </div>
        </section>

        <section className="gt2-about-contact">
          <div>
            <p className="gt2-eyebrow">04 / CONTACT & SOURCE</p>
            <h2>Corrections and requests</h2>
            <p>
              For takedown, correction or domain-blocklist requests, use the configured contact
              address when available, or open an issue in the source repository.
            </p>
          </div>
          <div className="gt2-about-links">
            {contactEmail ? (
              <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
            ) : (
              <a href="https://github.com/asg-7/GhostTrail/issues" target="_blank" rel="noreferrer">
                Open a GitHub issue
              </a>
            )}
            <a href="https://github.com/asg-7/GhostTrail" target="_blank" rel="noreferrer">
              Source code on GitHub
            </a>
          </div>
        </section>

        <div className="gt2-about-back">
          <Link href="/">Return to GhostTrail <span aria-hidden="true">↗</span></Link>
        </div>
      </main>

      <footer className="gt2-footer">
        <Link href="/" className="gt2-wordmark"><span className="gt2-mark" aria-hidden="true">G</span><span>GhostTrail</span></Link>
        <p>Digital archaeology from public records.</p>
        <div><Link href="/compare">Compare</Link><Link href="/">Trace a domain</Link></div>
      </footer>
    </div>
  );
}
