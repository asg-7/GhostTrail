import { describe, expect, it } from "vitest";
import { INVALID_DOMAIN_COPY, normalizeClientDomain, PRIVATE_DOMAIN_COPY } from "@/lib/domain";
import { countAtYear, newInYear, snapshotForYear, visibleNodes } from "@/lib/year";
import type { CertNode, CertsResponse, Snapshot } from "@/lib/types";

describe("normalizeClientDomain", () => {
  it("normalizes schemes, www, paths, ports, and trailing dots", () => {
    expect(normalizeClientDomain("https://www.Swiggy.com:443/home?a=1#b")).toEqual({
      ok: true,
      host: "swiggy.com",
    });
    expect(normalizeClientDomain("api.eu.swiggy.com.")).toEqual({
      ok: true,
      host: "api.eu.swiggy.com",
    });
  });

  it("rejects IPs, localhost, and private suffixes with exact copy", () => {
    for (const bad of [
      "127.0.0.1",
      "192.168.1.1",
      "http://localhost:3000",
      "[::1]",
      "0x7f000001",
      "db.internal",
      "printer.local",
    ]) {
      const res = normalizeClientDomain(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.message).toBe(PRIVATE_DOMAIN_COPY);
    }
  });

  it("rejects malformed domains with exact copy", () => {
    for (const bad of ["", "notadomain", "-bad.com", "x".repeat(301)]) {
      const res = normalizeClientDomain(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.message).toBe(INVALID_DOMAIN_COPY);
    }
  });
});

describe("year helpers", () => {
  const snaps: Snapshot[] = [
    {
      year: 2015,
      timestamp: "20150101000000",
      original: "http://swiggy.com/",
      statuscode: 200,
      replay_url: "https://web.archive.org/web/20150101000000if_/http://swiggy.com/",
      archive_url: "https://web.archive.org/web/20150101000000/http://swiggy.com/",
    },
    {
      year: 2018,
      timestamp: "20180202000000",
      original: "https://swiggy.com/",
      statuscode: 200,
      replay_url: "https://web.archive.org/web/20180202000000if_/https://swiggy.com/",
      archive_url: "https://web.archive.org/web/20180202000000/https://swiggy.com/",
    },
  ];

  it("selects greatest snapshot <= year or earliest with isFuture=true", () => {
    expect(snapshotForYear(snaps, 2016)).toEqual({ snapshot: snaps[0], isFuture: false });
    expect(snapshotForYear(snaps, 2018)).toEqual({ snapshot: snaps[1], isFuture: false });
    expect(snapshotForYear(snaps, 2012)).toEqual({ snapshot: snaps[0], isFuture: true });
    expect(snapshotForYear([], 2020)).toEqual({ snapshot: null, isFuture: false });
  });

  it("filters visibleNodes and calculates countAtYear/newInYear", () => {
    const nodes: CertNode[] = [
      {
        id: "swiggy.com",
        fqdn: "swiggy.com",
        label: "@",
        parent: null,
        bucket: "root",
        first_seen: "2015-01-01",
        first_seen_year: 2015,
        last_not_after: "2025-01-01",
        cert_count: 1,
        issuers: [],
        resolves: true,
        status: "active",
        first_cert_id: 1,
        has_wildcard_cert: false,
      },
      {
        id: "api.swiggy.com",
        fqdn: "api.swiggy.com",
        label: "api",
        parent: "swiggy.com",
        bucket: "infra",
        first_seen: "2016-01-01",
        first_seen_year: 2016,
        last_not_after: "2025-01-01",
        cert_count: 2,
        issuers: [],
        resolves: true,
        status: "active",
        first_cert_id: 2,
        has_wildcard_cert: false,
      },
      {
        id: "old.swiggy.com",
        fqdn: "old.swiggy.com",
        label: "old",
        parent: "swiggy.com",
        bucket: "ghost",
        first_seen: "2017-01-01",
        first_seen_year: 2017,
        last_not_after: "2018-01-01",
        cert_count: 1,
        issuers: [],
        resolves: false,
        status: "ghost",
        first_cert_id: 3,
        has_wildcard_cert: false,
      },
    ];

    const visible2016 = visibleNodes(nodes, 2016, {
      root: true,
      customer: true,
      internal: true,
      infra: true,
      ghost: true,
      other: true,
    });
    expect(visible2016.map((n) => n.id)).toEqual(["swiggy.com", "api.swiggy.com"]);

    const certsStub = {
      nodes,
      summary: {
        cumulative_by_year: [
          { year: 2015, count: 0 },
          { year: 2016, count: 1 },
          { year: 2017, count: 2 },
        ],
      },
    } as unknown as CertsResponse;

    expect(countAtYear(certsStub, 2016)).toBe(1);
    expect(newInYear(certsStub, 2017)).toBe(1);
  });
});
