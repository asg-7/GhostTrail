import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Graveyard } from "@/components/explorer/Graveyard";
import { ShareCard } from "@/components/share/ShareCard";
import type { CertsResponse, ForgottenPage } from "@/lib/types";

describe("Sprint C components", () => {
  it("Graveyard filters by status and triggers Preview snapshot", () => {
    const pages: ForgottenPage[] = [
      {
        path: "/careers",
        url: "https://swiggy.com/careers",
        first_seen: "2015-03-01",
        first_seen_year: 2015,
        wayback_timestamp: "20150301000000",
        archive_url: "https://web.archive.org/web/20150301000000/http://swiggy.com/careers",
        replay_url: "https://web.archive.org/web/20150301000000if_/http://swiggy.com/careers",
        score: 10,
        current: {
          state: "gone",
          status: 404,
          location: null,
          redirect_chain: [{ url: "https://swiggy.com/careers", status: 301 }],
          final_url: "https://swiggy.com/404",
          chain_complete: false,
          incomplete_reason: "Redirect leaves the target domain; external destination was not probed.",
          checked_at: "2026-01-01T00:00:00Z",
        },
      },
      {
        path: "/about",
        url: "https://swiggy.com/about",
        first_seen: "2016-01-01",
        first_seen_year: 2016,
        wayback_timestamp: "20160101000000",
        archive_url: "https://web.archive.org/web/20160101000000/http://swiggy.com/about",
        replay_url: "https://web.archive.org/web/20160101000000if_/http://swiggy.com/about",
        score: 8,
        current: {
          state: "alive",
          status: 200,
          location: null,
          checked_at: "2026-01-01T00:00:00Z",
        },
      },
    ];

    const onOpen = vi.fn();
    render(<Graveyard pages={pages} onOpenInTimeMachine={onOpen} />);

    expect(screen.getByText("/careers")).toBeInTheDocument();
    expect(screen.getByText("/about")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Unavailable 1/ }));
    expect(screen.getByText("/careers")).toBeInTheDocument();
    expect(screen.queryByText("/about")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Inspect route/i }));
    expect(screen.getByText(/Incomplete chain:/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preview capture/i }));
    expect(onOpen).toHaveBeenCalledWith(pages[0]);
  });

  it("ShareCard renders Then -> Now subdomain counts and headless SVG mini-graphs", () => {
    const certs: CertsResponse = {
      domain: { input: "swiggy.com", host: "swiggy.com", registrable: "swiggy.com", display: "swiggy.com" },
      generated_at: "2026-01-01T00:00:00Z",
      source: "crtsh",
      truncated: false,
      total_certs_seen: 10,
      total_names_seen: 3,
      dns_wildcard: false,
      years: { first: 2016, last: 2026 },
      summary: {
        total_subdomains: 3,
        by_bucket: { customer: 1, internal: 1, infra: 1, ghost: 0, other: 0 },
        cumulative_by_year: [
          { year: 2016, count: 1 },
          { year: 2026, count: 3 },
        ],
        top_issuers: [{ name: "Let's Encrypt", count: 3 }],
        wildcard_hosts: [],
      },
      nodes: [
        {
          id: "swiggy.com",
          fqdn: "swiggy.com",
          label: "@",
          parent: null,
          bucket: "root",
          first_seen: "2016-01-01",
          first_seen_year: 2016,
          last_not_after: "2026-01-01",
          cert_count: 1,
          issuers: [],
          resolves: true,
          status: "active",
          first_cert_id: 1,
          has_wildcard_cert: false,
        },
        {
          id: "www.swiggy.com",
          fqdn: "www.swiggy.com",
          label: "www",
          parent: "swiggy.com",
          bucket: "customer",
          first_seen: "2016-02-01",
          first_seen_year: 2016,
          last_not_after: "2026-01-01",
          cert_count: 2,
          issuers: [],
          resolves: true,
          status: "active",
          first_cert_id: 2,
          has_wildcard_cert: false,
        },
        {
          id: "api.swiggy.com",
          fqdn: "api.swiggy.com",
          label: "api",
          parent: "swiggy.com",
          bucket: "infra",
          first_seen: "2020-02-01",
          first_seen_year: 2020,
          last_not_after: "2026-01-01",
          cert_count: 2,
          issuers: [],
          resolves: true,
          status: "active",
          first_cert_id: 3,
          has_wildcard_cert: false,
        },
        {
          id: "stg.swiggy.com",
          fqdn: "stg.swiggy.com",
          label: "stg",
          parent: "swiggy.com",
          bucket: "internal",
          first_seen: "2021-02-01",
          first_seen_year: 2021,
          last_not_after: "2026-01-01",
          cert_count: 1,
          issuers: [],
          resolves: true,
          status: "active",
          first_cert_id: 4,
          has_wildcard_cert: false,
        },
      ],
      omitted: { count: 0, by_bucket: {} },
      cache: { hit: false, fetched_at: "", expires_at: "", stale: false },
    };

    const { container } = render(<ShareCard domain="swiggy.com" certs={certs} />);
    expect(screen.getByText("1 subdomains → 3 subdomains")).toBeInTheDocument();
    expect(container.querySelectorAll("svg").length).toBe(2);
  });
});
