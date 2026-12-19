import { test, expect, type Page } from "@playwright/test";

function makeCertsFixture(host: string, firstYear = 2016) {
  return {
    domain: { input: host, host, registrable: host, display: host },
    generated_at: "2026-01-01T00:00:00Z",
    source: "crtsh",
    truncated: false,
    total_certs_seen: 12,
    total_names_seen: 3,
    dns_wildcard: false,
    years: { first: firstYear, last: 2026 },
    summary: {
      total_subdomains: 3,
      by_bucket: { customer: 1, internal: 0, infra: 1, ghost: 1, other: 0 },
      cumulative_by_year: [
        { year: firstYear, count: 1 },
        { year: 2020, count: 2 },
        { year: 2026, count: 3 },
      ],
      top_issuers: [{ name: "Let's Encrypt", count: 3 }],
      wildcard_hosts: [],
    },
    nodes: [
      {
        id: host,
        fqdn: host,
        label: "@",
        parent: null,
        bucket: "root",
        first_seen: `${firstYear}-01-10`,
        first_seen_year: firstYear,
        last_not_after: "2027-01-10",
        cert_count: 2,
        issuers: ["Let's Encrypt"],
        resolves: true,
        status: "active",
        first_cert_id: 101,
        has_wildcard_cert: false,
      },
      {
        id: `www.${host}`,
        fqdn: `www.${host}`,
        label: "www",
        parent: host,
        bucket: "customer",
        first_seen: `${firstYear}-02-10`,
        first_seen_year: firstYear,
        last_not_after: "2027-01-10",
        cert_count: 4,
        issuers: ["Let's Encrypt"],
        resolves: true,
        status: "active",
        first_cert_id: 102,
        has_wildcard_cert: false,
      },
      {
        id: `api.${host}`,
        fqdn: `api.${host}`,
        label: "api",
        parent: host,
        bucket: "infra",
        first_seen: "2020-03-15",
        first_seen_year: 2020,
        last_not_after: "2027-01-10",
        cert_count: 5,
        issuers: ["Let's Encrypt"],
        resolves: true,
        status: "active",
        first_cert_id: 103,
        has_wildcard_cert: false,
      },
      {
        id: `legacy.${host}`,
        fqdn: `legacy.${host}`,
        label: "legacy",
        parent: host,
        bucket: "ghost",
        first_seen: "2022-05-01",
        first_seen_year: 2022,
        last_not_after: "2023-05-01",
        cert_count: 1,
        issuers: ["Let's Encrypt"],
        resolves: false,
        status: "ghost",
        first_cert_id: 104,
        has_wildcard_cert: false,
      },
    ],
    omitted: { count: 0, by_bucket: {} },
    cache: { hit: true, fetched_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-08T00:00:00Z", stale: false },
  };
}

function makeTimelineFixture(host: string) {
  return {
    domain: { input: host, host, registrable: host, display: host },
    generated_at: "2026-01-01T00:00:00Z",
    years: { first: 2016, last: 2026 },
    snapshots: [
      {
        year: 2016,
        timestamp: "20160401000000",
        original: `http://${host}/`,
        statuscode: 200,
        replay_url: `https://web.archive.org/web/20160401000000if_/http://${host}/`,
        archive_url: `https://web.archive.org/web/20160401000000/http://${host}/`,
      },
      {
        year: 2026,
        timestamp: "20260101000000",
        original: `https://${host}/`,
        statuscode: 200,
        replay_url: `https://web.archive.org/web/20260101000000if_/https://${host}/`,
        archive_url: `https://web.archive.org/web/20260101000000/https://${host}/`,
      },
    ],
    forgotten_pages: [
      {
        path: "/careers",
        url: `https://${host}/careers`,
        first_seen: "2016-05-01",
        first_seen_year: 2016,
        wayback_timestamp: "20160501000000",
        archive_url: `https://web.archive.org/web/20160501000000/http://${host}/careers`,
        replay_url: `https://web.archive.org/web/20160501000000if_/http://${host}/careers`,
        score: 10,
        current: {
          state: "gone",
          status: 404,
          location: null,
          checked_at: "2026-01-01T00:00:00Z",
        },
      },
    ],
    stats: { html_paths_seen: 10, paths_checked: 1 },
    cache: { hit: true, fetched_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-08T00:00:00Z", stale: false },
  };
}

function makeHeadersFixture(host: string) {
  return {
    domain: { input: host, host, registrable: host, display: host },
    generated_at: "2026-01-01T00:00:00Z",
    reachable: true,
    final_url: `https://${host}/`,
    redirect_chain: [],
    status: 200,
    http_version: "HTTP/2",
    response_ms: 88,
    pills: [
      { id: "cloudflare", label: "Cloudflare", category: "cdn", evidence: "header cf-ray present" },
    ],
    security_headers: {
      hsts: true,
      csp: true,
      x_frame_options: true,
      x_content_type_options: true,
      referrer_policy: true,
      permissions_policy: false,
    },
    public_headers: { server: "cloudflare", "cf-ray": "123-BOM" },
    cache: { hit: true, fetched_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-02T00:00:00Z", stale: false },
  };
}

async function mockApi(page: Page, state?: { failCerts: boolean }) {
  await page.route("**/api/certs**", async (route) => {
    const url = new URL(route.request().url());
    const domain = url.searchParams.get("domain") || "swiggy.com";
    if (state?.failCerts) {
      await route.fulfill({
        status: 504,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "UPSTREAM_TIMEOUT",
            message: "crt.sh is taking too long right now. Everything else is shown. Retry graph",
          },
        }),
      });
      return;
    }
    const firstYear = domain === "zomato.com" ? 2015 : 2016;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeCertsFixture(domain, firstYear)),
    });
  });

  await page.route("**/api/timeline**", async (route) => {
    const url = new URL(route.request().url());
    const domain = url.searchParams.get("domain") || "swiggy.com";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeTimelineFixture(domain)),
    });
  });

  await page.route("**/api/headers**", async (route) => {
    const url = new URL(route.request().url());
    const domain = url.searchParams.get("domain") || "swiggy.com";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeHeadersFixture(domain)),
    });
  });

  await page.route("https://web.archive.org/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body><h1>Archived page</h1></body></html>",
    });
  });
}

test.describe("GhostTrail E2E", () => {
  test("1-3. Landing -> Explorer pills, slider URL sync, Table -> NodeDrawer", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByLabel("Enter a public domain to trace").fill("swiggy.com");
    await page.locator("#trace").getByRole("button", { name: "Trace domain" }).click();

    await expect(page).toHaveURL(/\/d\/swiggy\.com/);
    await expect(page.getByText("Cloudflare")).toBeVisible();
    await expect(page.getByTitle(/Archived homepage of swiggy\.com/i)).toBeVisible();
    await expect(page.getByLabel(/Obsidian Brain footprint visualization/i)).toBeVisible();

    await page.getByRole("button", { name: /Inspect route/i }).first().click();
    await expect(page.getByText(/Path & redirect inspector/i)).toBeVisible();

    const slider = page.getByRole("slider", { name: "Timeline year" }).last();
    await slider.fill("2016");
    await expect(page).toHaveURL(/y=2016/);

    await page.getByRole("tab", { name: "Table" }).click();
    await page.getByText("www.swiggy.com").click();
    await expect(page.getByRole("link", { name: /View on crt\.sh/i })).toBeVisible();
  });

  test("4. Certs 504 degrades independently and recovers on Retry", async ({ page }) => {
    const state = { failCerts: true };
    await mockApi(page, state);
    await page.goto("/d/swiggy.com");

    await expect(page.getByText("Cloudflare")).toBeVisible();
    const alert = page.locator('[role="alert"]:not(#__next-route-announcer__)').first();
    await expect(alert).toContainText(/crt\.sh is taking too long/i, { timeout: 15_000 });

    state.failCerts = false;
    await alert.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByText("subdomains observed by")).toBeVisible();
  });

  test("5. Share modal triggers PNG download with expected filename @share-download", async ({ page }) => {
    await mockApi(page);
    await page.goto("/d/swiggy.com");
    await expect(page.getByText("Cloudflare")).toBeVisible();

    await page.getByRole("button", { name: "Share card" }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download PNG" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("ghosttrail-swiggy.com-2016-2026.png");
  });

  test("6. Compare Play advances both counters", async ({ page }) => {
    await mockApi(page);
    await page.goto("/compare?a=swiggy.com&b=zomato.com&y=2016");
    await expect(page.getByText("Larger footprint in 2016")).toBeVisible();
    await page.getByRole("button", { name: "Play timeline" }).click();
    await expect(page.getByText(/Year 201[789]/)).toBeVisible({ timeout: 6000 });
  });

  test("7. Mobile viewport (390x844) stacks layout with bottom-sheet drawer", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page);
    await page.goto("/d/swiggy.com");
    await expect(page.getByText("Cloudflare")).toBeVisible();
    await page.getByRole("tab", { name: "Table" }).click();
    await page.getByText("www.swiggy.com").click();
    await expect(page.getByRole("dialog", { name: /Details for www\.swiggy\.com/i })).toBeVisible();
  });

  test("8. Invalid IP 192.168.1.1 rejected cleanly with zero /api calls", async ({ page }) => {
    let apiCalls = 0;
    await page.route("**/api/**", async (route) => {
      apiCalls += 1;
      await route.abort();
    });
    await page.goto("/");
    await page.getByLabel("Enter a public domain to trace").fill("192.168.1.1");
    await page.locator("#trace").getByRole("button", { name: "Trace domain" }).click();
    await expect(
      page.locator('p[role="alert"]'),
    ).toHaveText(
      "GhostTrail only looks at public domains — not IP addresses or private networks.",
    );
    expect(apiCalls).toBe(0);
  });
});
