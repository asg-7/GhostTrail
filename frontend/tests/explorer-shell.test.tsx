import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LandingPage from "@/app/page";
import { StackPills } from "@/components/explorer/StackPills";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("LandingPage & StackPills", () => {
  it("renders the editorial GhostTrail landing page", () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <LandingPage />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { name: /Trace the history\s*behind a domain\./ })).toBeInTheDocument();
    expect(
      screen.getByText(/Explore archived pages, historical paths, redirect chains and the public certificate footprint/),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Trace domain" }).length).toBeGreaterThanOrEqual(1);
  });

  it("renders StackPills error and unreachable states independently", () => {
    render(
      <StackPills
        domain="example.com"
        isPending={false}
        error={new Error("fail")}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't read headers.");

    render(
      <StackPills
        domain="quiet.example"
        isPending={false}
        error={null}
        data={{
          domain: { input: "quiet.example", host: "quiet.example", registrable: "quiet.example", display: "quiet.example" },
          generated_at: "2026-01-01T00:00:00Z",
          reachable: false,
          final_url: null,
          redirect_chain: [],
          status: null,
          http_version: null,
          response_ms: null,
          pills: [],
          security_headers: {
            hsts: false,
            csp: false,
            x_frame_options: false,
            x_content_type_options: false,
            referrer_policy: false,
            permissions_policy: false,
          },
          public_headers: {},
          cache: { hit: false, fetched_at: "", expires_at: "", stale: false },
        }}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText(/did not respond to a plain public HTTP request/i)).toBeInTheDocument();
  });
});
