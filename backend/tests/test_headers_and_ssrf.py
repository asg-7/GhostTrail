import socket

import httpx
import pytest
import respx

from app.cache import cache_store
from app.domain import normalize_domain
from app.errors import ApiError
from app.netsafe import SafeFetchResult, is_public_ip, safe_fetch
from app.services.headers import build_headers_response, detect_stack_pills, filter_public_headers


@pytest.mark.parametrize(
    ("headers", "expected_id"),
    [
        ({"cf-ray": "123-BOM"}, "cloudflare"),
        ({"x-vercel-id": "bom1::abc"}, "vercel"),
        ({"x-nf-request-id": "nf-1"}, "netlify"),
        ({"x-amz-cf-id": "cf-1"}, "cloudfront"),
        ({"x-amzn-requestid": "req-1"}, "aws"),
        ({"x-served-by": "cache-bom123"}, "fastly"),
        ({"server": "AkamaiGHost"}, "akamai"),
        ({"x-azure-ref": "az-1"}, "azure"),
        ({"server": "gws"}, "gcp"),
        ({"x-github-request-id": "gh-1"}, "github-pages"),
        ({"fly-request-id": "fly-1"}, "fly"),
        ({"x-render-origin-server": "Render"}, "render"),
        ({"x-shopify-stage": "production"}, "shopify"),
        ({"x-wix-request-id": "wix-1"}, "wix"),
        ({"x-pingback": "https://example.com/xmlrpc.php"}, "wordpress"),
        ({"x-drupal-cache": "HIT"}, "drupal"),
        ({"x-powered-by": "Next.js"}, "nextjs"),
        ({"x-powered-by": "Express"}, "express"),
        ({"x-powered-by": "PHP/8.2"}, "php"),
        ({"x-powered-by": "ASP.NET"}, "aspnet"),
        ({"server": "nginx/1.25.3"}, "nginx"),
        ({"alt-svc": 'h3=":443"; ma=86400'}, "http3"),
    ],
)
def test_detect_stack_pills_all_signatures(headers, expected_id):
    pills = detect_stack_pills(headers)
    assert any(p.id == expected_id for p in pills)


def test_filter_public_headers_strips_set_cookie():
    filtered = filter_public_headers(
        {
            "server": "cloudflare",
            "set-cookie": "session=secret; HttpOnly",
            "x-custom-secret": "nope",
            "content-security-policy": "default-src 'self'",
        }
    )
    assert "set-cookie" not in filtered
    assert "x-custom-secret" not in filtered
    assert filtered["server"] == "cloudflare"
    assert filtered["content-security-policy"] == "present"


@pytest.mark.asyncio
async def test_headers_pipeline_unreachable_returns_ok():
    cache_store.clear_memory()
    info = normalize_domain("unreachable.example.com")

    async def fake_probe(_host: str):
        return None

    resp, _ = await build_headers_response(info, probe_fn=fake_probe)
    assert resp.reachable is False
    assert resp.pills == []
    assert resp.status is None


@pytest.mark.asyncio
async def test_headers_pipeline_redirect_and_pills():
    cache_store.clear_memory()
    info = normalize_domain("example.com")

    async def fake_probe(_host: str) -> SafeFetchResult:
        return SafeFetchResult(
            final_url="https://www.example.com/",
            status=200,
            http_version="HTTP/2",
            headers={
                "server": "cloudflare",
                "cf-ray": "999",
                "set-cookie": "sid=bad",
                "strict-transport-security": "max-age=31536000",
            },
            redirect_chain=[{"url": "https://example.com/", "status": 301}],
            response_ms=42,
        )

    resp, _ = await build_headers_response(info, probe_fn=fake_probe)
    assert resp.reachable is True
    assert resp.security_headers.hsts is True
    assert "set-cookie" not in resp.public_headers
    assert resp.pills[0].id == "cloudflare"


@pytest.mark.parametrize(
    "bad_ip",
    [
        "127.0.0.1",
        "10.0.0.5",
        "172.16.0.1",
        "192.168.1.10",
        "169.254.169.254",
        "::1",
        "fe80::1",
        "fd00:ec2::254",
        "100.64.0.1",
        "0.0.0.0",
    ],
)
def test_ssrf_private_ips_rejected(bad_ip):
    assert is_public_ip(bad_ip) is False


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "resolved_ips",
    [
        ["127.0.0.1"],
        ["10.0.0.5"],
        ["169.254.169.254"],
        ["::1"],
        ["100.64.0.1"],
        ["93.184.216.34", "10.0.0.5"],  # mixed public + private A records
    ],
)
async def test_ssrf_blocks_private_dns_resolutions(monkeypatch, resolved_ips):
    async def fake_resolve(_host: str, _port: int):
        for ip in resolved_ips:
            if not is_public_ip(ip):
                raise ApiError("INVALID_DOMAIN", "blocked")
        return resolved_ips

    # Also test resolve_public_ips directly via getaddrinfo mock
    import asyncio

    loop = asyncio.get_running_loop()

    async def fake_getaddrinfo(host, port, **kwargs):
        return [
            (
                socket.AF_INET6 if ":" in ip else socket.AF_INET,
                socket.SOCK_STREAM,
                6,
                "",
                (ip, port),
            )
            for ip in resolved_ips
        ]

    monkeypatch.setattr(loop, "getaddrinfo", fake_getaddrinfo)
    with pytest.raises(ApiError) as exc_info:
        await safe_fetch("https://example.com/", allowed_host="example.com")
    assert exc_info.value.code == "INVALID_DOMAIN"


@pytest.mark.asyncio
async def test_ssrf_blocks_redirect_to_private_ip_and_bad_port(monkeypatch):
    import asyncio

    loop = asyncio.get_running_loop()

    async def fake_getaddrinfo(host, port, **kwargs):
        ip = "127.0.0.1" if host == "internal.example.com" else "93.184.216.34"
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port))]

    monkeypatch.setattr(loop, "getaddrinfo", fake_getaddrinfo)

    with respx.mock:
        respx.get("https://93.184.216.34:443/").mock(
            return_value=httpx.Response(
                302, headers={"location": "https://internal.example.com/admin"}
            )
        )
        with pytest.raises(ApiError) as exc1:
            await safe_fetch(
                "https://example.com/",
                allowed_host="example.com",
                allow_cross_host_redirects=True,
            )
        assert exc1.value.code == "INVALID_DOMAIN"

    with respx.mock:
        respx.get("https://93.184.216.34:443/").mock(
            return_value=httpx.Response(302, headers={"location": "https://example.com:8443/secret"})
        )
        with pytest.raises(ApiError) as exc2:
            await safe_fetch(
                "https://example.com/",
                allowed_host="example.com",
                allow_cross_host_redirects=True,
            )
        assert exc2.value.code == "INVALID_DOMAIN"


@pytest.mark.asyncio
async def test_ssrf_pins_ip_against_dns_rebinding(monkeypatch):
    import asyncio

    loop = asyncio.get_running_loop()
    calls = 0

    async def rebinding_getaddrinfo(host, port, **kwargs):
        nonlocal calls
        calls += 1
        ip = "93.184.216.34" if calls == 1 else "127.0.0.1"
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port))]

    monkeypatch.setattr(loop, "getaddrinfo", rebinding_getaddrinfo)

    with respx.mock:
        pinned_route = respx.get("https://93.184.216.34:443/").mock(
            return_value=httpx.Response(200, headers={"server": "nginx"})
        )
        res = await safe_fetch("https://example.com/", allowed_host="example.com")
        assert pinned_route.called
        sent_req = pinned_route.calls[0].request
        assert sent_req.headers["Host"] == "example.com"
        assert res.status == 200
