import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CuratedDirectory } from "@/components/search/CuratedDirectory";
import { TimePreview } from "@/components/explorer/TimePreview";
import { OdometerNumber, ThinkingOrb } from "@/components/ui/MotionPrimitives";
import { CURATED_DOMAINS } from "@/lib/curatedDomains";
import { archiveCache } from "@/lib/archiveCache";
import type { Snapshot } from "@/lib/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

describe("Sprint 2-5 redesign regression coverage", () => {
  it("CuratedDirectory exposes 20+ domains and filters cleanly by category", () => {
    expect(CURATED_DOMAINS.length).toBeGreaterThanOrEqual(20);
    render(<CuratedDirectory />);
    expect(screen.getByText("openai.com")).toBeInTheDocument();
    expect(screen.getByText("stripe.com")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /AI & research/i }));
    expect(screen.getByText("anthropic.com")).toBeInTheDocument();
    expect(screen.queryByText("swiggy.com")).not.toBeInTheDocument();
  });

  it("TimePreview starts interactable by default and reuses captures with matching CDX digest", () => {
    archiveCache.clear();
    const snaps: Snapshot[] = [
      {
        year: 2024,
        timestamp: "20240201000000",
        original: "https://example.org/",
        statuscode: 200,
        digest: "ABC123DIGEST",
        replay_url: "https://web.archive.org/web/20240201000000if_/https://example.org/",
        archive_url: "https://web.archive.org/web/20240201000000/https://example.org/",
      },
      {
        year: 2025,
        timestamp: "20250201000000",
        original: "https://example.org/",
        statuscode: 200,
        digest: "ABC123DIGEST",
        replay_url: "https://web.archive.org/web/20250201000000if_/https://example.org/",
        archive_url: "https://web.archive.org/web/20250201000000/https://example.org/",
      },
    ];

    const { rerender } = render(<TimePreview domain="example.org" snapshots={snaps} year={2024} />);
    const toggle = screen.getByRole("button", { name: /Interactive/i });
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    const frame = screen.getByTitle("Archived homepage of example.org in 2024");
    fireEvent.load(frame);

    rerender(<TimePreview domain="example.org" snapshots={snaps} year={2025} />);
    expect(screen.getByText("Same digest")).toBeInTheDocument();
  });

  it("OdometerNumber and ThinkingOrb render cleanly", () => {
    render(
      <div>
        <OdometerNumber value={1842} />
        <ThinkingOrb size={64} label="TRACING" />
      </div>,
    );
    expect(screen.getByLabelText("1,842")).toBeInTheDocument();
    expect(screen.getByText("TRACING")).toBeInTheDocument();
  });
});
