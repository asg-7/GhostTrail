"""Pre-warm GhostTrail backend caches for curated directory domains."""

from __future__ import annotations

import argparse
import asyncio
import time

import httpx

CURATED_DOMAINS: tuple[str, ...] = (
    "github.com",
    "vercel.com",
    "cloudflare.com",
    "stripe.com",
    "supabase.com",
    "linear.app",
    "wikipedia.org",
    "archive.org",
    "mozilla.org",
    "nytimes.com",
    "bbc.co.uk",
    "arxiv.org",
    "openai.com",
    "anthropic.com",
    "huggingface.co",
    "deepmind.google",
    "swiggy.com",
    "zomato.com",
    "shopify.com",
    "spotify.com",
    "airbnb.com",
    "adyen.com",
)


async def warm_domain(client: httpx.AsyncClient, base_url: str, domain: str) -> None:
    t0 = time.monotonic()
    urls = [
        f"{base_url}/api/certs?domain={domain}",
        f"{base_url}/api/timeline?domain={domain}",
        f"{base_url}/api/headers?domain={domain}",
    ]
    results = await asyncio.gather(*(client.get(url) for url in urls), return_exceptions=True)
    statuses = [
        str(r.status_code) if isinstance(r, httpx.Response) else f"ERR:{type(r).__name__}"
        for r in results
    ]
    elapsed_ms = round((time.monotonic() - t0) * 1000)
    print(f"[{elapsed_ms:>5} ms] {domain:<18} -> {' / '.join(statuses)}")


async def main(base_url: str, concurrency: int) -> None:
    sem = asyncio.Semaphore(max(1, concurrency))
    timeout = httpx.Timeout(connect=10.0, read=60.0, write=10.0, pool=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client:

        async def _run(host: str) -> None:
            async with sem:
                await warm_domain(client, base_url.rstrip("/"), host)

        await asyncio.gather(*(_run(domain) for domain in CURATED_DOMAINS))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Pre-warm curated GhostTrail domain caches.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000", help="Backend API base URL")
    parser.add_argument("--concurrency", type=int, default=2, help="Domains warmed concurrently")
    args = parser.parse_args()
    asyncio.run(main(args.base_url, args.concurrency))
