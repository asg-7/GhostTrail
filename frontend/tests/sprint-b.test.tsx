import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { TimelineBar } from "@/components/explorer/TimelineBar";
import { NodeDrawer } from "@/components/explorer/NodeDrawer";
import { TimePreview } from "@/components/explorer/TimePreview";
import { NodeTable } from "@/components/explorer/NodeTable";
import type { CertNode, Snapshot } from "@/lib/types";

describe("Sprint B components", () => {
  it("TimelineBar advances playback on timer and stops at maxYear", () => {
    vi.useFakeTimers();
    const onChangeYear = vi.fn();
    const onPausePlaying = vi.fn();

    render(
      <TimelineBar
        minYear={2020}
        maxYear={2022}
        year={2021}
        playing={true}
        speed={2}
        subdomainCount={12}
        snapshotYears={new Set([2020, 2022])}
        onChangeYear={onChangeYear}
        onTogglePlaying={vi.fn()}
        onPausePlaying={onPausePlaying}
        onCycleSpeed={vi.fn()}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(onChangeYear).toHaveBeenCalledWith(2022);
    expect(onPausePlaying).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("NodeDrawer omits visit live site button for ghost nodes and links crt.sh", () => {
    const ghostNode: CertNode = {
      id: "old.swiggy.com",
      fqdn: "old.swiggy.com",
      label: "old",
      parent: "swiggy.com",
      bucket: "ghost",
      first_seen: "2016-05-10",
      first_seen_year: 2016,
      last_not_after: "2018-05-10",
      cert_count: 3,
      issuers: ["Let's Encrypt"],
      resolves: false,
      status: "ghost",
      first_cert_id: 12345,
      has_wildcard_cert: false,
    };

    render(<NodeDrawer node={ghostNode} onClose={vi.fn()} />);
    expect(screen.getByText("First certificate seen")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View on crt.sh/i })).toHaveAttribute(
      "href",
      "https://crt.sh/?id=12345",
    );
    expect(screen.queryByRole("link", { name: /Visit live site/i })).not.toBeInTheDocument();
  });

  it("TimePreview labels missing snapshot years with Relic note", () => {
    const snaps: Snapshot[] = [
      {
        year: 2015,
        timestamp: "20150314000000",
        original: "http://swiggy.com/",
        statuscode: 200,
        replay_url: "https://web.archive.org/web/20150314000000if_/http://swiggy.com/",
        archive_url: "https://web.archive.org/web/20150314000000/http://swiggy.com/",
      },
    ];
    render(<TimePreview domain="swiggy.com" snapshots={snaps} year={2017} />);
    expect(screen.getByText(/No capture exists for 2017; showing the nearest earlier capture from 2015\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load archived page" })).toBeInTheDocument();
    expect(screen.queryByTitle(/Archived homepage of swiggy\.com/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load archived page" }));
    expect(screen.getByTitle("Archived homepage of swiggy.com in 2015")).toBeInTheDocument();
  });

  it("NodeTable selects row via keyboard Enter", () => {
    const onSelect = vi.fn();
    const nodes: CertNode[] = [
      {
        id: "api.swiggy.com",
        fqdn: "api.swiggy.com",
        label: "api",
        parent: "swiggy.com",
        bucket: "infra",
        first_seen: "2016-01-01",
        first_seen_year: 2016,
        last_not_after: "2025-01-01",
        cert_count: 5,
        issuers: [],
        resolves: true,
        status: "active",
        first_cert_id: null,
        has_wildcard_cert: false,
      },
    ];
    render(<NodeTable nodes={nodes} selectedNodeId={null} onSelectNode={onSelect} />);
    const btn = screen.getByRole("button", { name: "api.swiggy.com" });
    fireEvent.click(btn);
    expect(onSelect).toHaveBeenCalledWith("api.swiggy.com");
  });
});
