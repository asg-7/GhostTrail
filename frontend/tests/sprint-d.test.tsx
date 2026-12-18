import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RaceBars } from "@/components/compare/RaceBars";
import { HeadToHead } from "@/components/compare/HeadToHead";
import { CompareShareCard } from "@/components/share/CompareShareCard";
import type { CertsResponse } from "@/lib/types";

function makeCerts(host: string, total: number, firstYear: number): CertsResponse {
  return {
    domain: { input: host, host, registrable: host, display: host },
    generated_at: "2026-01-01T00:00:00Z",
    source: "crtsh",
    truncated: false,
    total_certs_seen: total,
    total_names_seen: total,
    dns_wildcard: false,
    years: { first: firstYear, last: 2026 },
    summary: {
      total_subdomains: total,
      by_bucket: { customer: total, internal: 0, infra: 0, ghost: 0, other: 0 },
      cumulative_by_year: [
        { year: firstYear, count: 1 },
        { year: 2026, count: total },
      ],
      top_issuers: [{ name: "Let's Encrypt", count: total }],
      wildcard_hosts: [],
    },
    nodes: [],
    omitted: { count: 0, by_bucket: {} },
    cache: { hit: false, fetched_at: "", expires_at: "", stale: false },
  };
}

describe("Sprint D Compare components", () => {
  it("RaceBars shows neutral leader text without winner crowns", () => {
    render(
      <RaceBars
        domainA="swiggy.com"
        domainB="zomato.com"
        countA={42}
        countB={19}
        year={2022}
      />,
    );
    expect(screen.getByText("Larger footprint in 2022: swiggy.com")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("19")).toBeInTheDocument();
  });

  it("HeadToHead renders comparison rows cleanly", () => {
    render(
      <HeadToHead
        domainA="swiggy.com"
        domainB="zomato.com"
        certsA={makeCerts("swiggy.com", 50, 2015)}
        certsB={makeCerts("zomato.com", 30, 2014)}
      />,
    );
    expect(screen.getByText("Total subdomains")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
  });

  it("CompareShareCard renders caption and inline 2-series SVG chart", () => {
    const { container } = render(
      <CompareShareCard
        domainA="swiggy.com"
        domainB="zomato.com"
        certsA={makeCerts("swiggy.com", 50, 2015)}
        certsB={makeCerts("zomato.com", 30, 2014)}
        minYear={2014}
        maxYear={2026}
        selectedYear={2026}
      />,
    );
    expect(
      screen.getByText("swiggy.com vs zomato.com: subdomain footprint, 2014–2026"),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("svg path").length).toBe(2);
  });
});
