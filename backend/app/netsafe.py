from __future__ import annotations

import asyncio
import ipaddress
import socket
import time
from dataclasses import dataclass
from urllib.parse import urljoin, urlsplit

import httpx

from .config import get_settings
from .domain import PRIVATE_DOMAIN_MSG, normalize_domain
from .errors import ApiError

_CGNAT_NET = ipaddress.ip_network("100.64.0.0/10")
_METADATA_IPS = {
    ipaddress.ip_address("169.254.169.254"),
    ipaddress.ip_address("fd00:ec2::254"),
}

safe_fetch_semaphore = asyncio.Semaphore(10)


def is_public_ip(ip_str: str) -> bool:
    """Return True iff ip_str is a globally routable, non-private, non-metadata IP."""
    try:
        ip = ipaddress.ip_address(ip_str.split("%", 1)[0])
    except ValueError:
        return False

    if ip in _METADATA_IPS:
        return False
    if ip.version == 4 and ip in _CGNAT_NET:
        return False
    if (
        not ip.is_global
        or ip.is_multicast
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_private
        or ip.is_reserved
        or ip.is_unspecified
    ):
        return False
    if ip.version == 6 and ip.ipv4_mapped is not None:
        return is_public_ip(str(ip.ipv4_mapped))
    return True


async def resolve_public_ips(hostname: str, port: int) -> list[str]:
    """Resolve A/AAAA records for hostname and ensure EVERY address is public."""
    loop = asyncio.get_running_loop()
    try:
        infos = await loop.getaddrinfo(
            hostname,
            port,
            family=socket.AF_UNSPEC,
            type=socket.SOCK_STREAM,
        )
    except socket.gaierror as exc:
        raise ApiError(
            "UPSTREAM_UNAVAILABLE",
            f"Couldn't resolve {hostname}.",
            detail=str(exc),
        ) from exc

    ips: list[str] = []
    seen: set[str] = set()
    for info in infos:
        sockaddr = info[4]
        if not sockaddr:
            continue
        ip_str = str(sockaddr[0]).split("%", 1)[0]
        if not is_public_ip(ip_str):
            raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)
        if ip_str not in seen:
            seen.add(ip_str)
            ips.append(ip_str)

    if not ips:
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)
    return ips


def _validate_url_target(
    url: str,
    *,
    allowed_host: str | None,
    allow_cross_host: bool,
) -> tuple[str, str, int, str]:
    parsed = urlsplit(url)
    scheme = parsed.scheme.lower()
    if scheme not in ("http", "https"):
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)
    if parsed.username or parsed.password:
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    hostname = (parsed.hostname or "").rstrip(".").lower()
    if not hostname:
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    try:
        port = parsed.port or (443 if scheme == "https" else 80)
    except ValueError as exc:
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG) from exc

    if port not in (80, 443):
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    # Validate hostname is a public domain (rejects IP literals, localhost, reserved suffixes)
    info = normalize_domain(hostname)
    if (
        not allow_cross_host
        and allowed_host
        and info.host != allowed_host
        and not info.host.endswith(f".{allowed_host}")
    ):
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    path = parsed.path or "/"
    if parsed.query:
        path = f"{path}?{parsed.query}"
    return scheme, info.host, port, path


@dataclass
class SafeFetchResult:
    final_url: str
    status: int
    http_version: str
    headers: dict[str, str]
    redirect_chain: list[dict[str, object]]
    response_ms: int


def _format_pinned_authority(ip_str: str, port: int) -> str:
    ip_obj = ipaddress.ip_address(ip_str)
    if ip_obj.version == 6:
        return f"[{ip_str}]:{port}"
    return f"{ip_str}:{port}"


async def safe_fetch(
    url: str,
    method: str = "GET",
    *,
    allowed_host: str | None = None,
    allow_cross_host_redirects: bool = False,
    stream_only: bool = True,
    timeout_s: float = 12.0,
    max_hops: int = 5,
    client: httpx.AsyncClient | None = None,
) -> SafeFetchResult:
    """Perform an SSRF-safe outbound HTTP(S) request with DNS pinning and manual redirects."""
    settings = get_settings()
    current_url = url
    redirect_chain: list[dict[str, object]] = []
    started = time.perf_counter()

    own_client = client is None
    http = client or httpx.AsyncClient(
        follow_redirects=False,
        verify=True,
        timeout=httpx.Timeout(connect=min(6.0, timeout_s), read=timeout_s, write=6.0, pool=6.0),
    )

    try:
        async with safe_fetch_semaphore:
            for hop in range(max_hops + 1):
                is_redirect_hop = hop > 0
                scheme, hostname, port, path = _validate_url_target(
                    current_url,
                    allowed_host=allowed_host,
                    allow_cross_host=is_redirect_hop and allow_cross_host_redirects,
                )
                ips = await resolve_public_ips(hostname, port)
                pinned_ip = ips[0]
                pinned_url = f"{scheme}://{_format_pinned_authority(pinned_ip, port)}{path}"

                req_headers = {
                    "Host": hostname,
                    "User-Agent": settings.user_agent,
                    "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
                }
                extensions = {"sni_hostname": hostname} if scheme == "https" else {}

                remaining_s = max(1.0, timeout_s - (time.perf_counter() - started))
                req_timeout = httpx.Timeout(
                    connect=min(6.0, remaining_s),
                    read=remaining_s,
                    write=remaining_s,
                    pool=remaining_s,
                )

                if stream_only:
                    async with http.stream(
                        method,
                        pinned_url,
                        headers=req_headers,
                        extensions=extensions,
                        timeout=req_timeout,
                    ) as resp:
                        _verify_peer_ip(resp)
                        status = resp.status_code
                        http_version = resp.http_version or "HTTP/1.1"
                        raw_headers = {k.lower(): v for k, v in resp.headers.items()}
                else:
                    resp = await http.request(
                        method,
                        pinned_url,
                        headers=req_headers,
                        extensions=extensions,
                        timeout=req_timeout,
                    )
                    _verify_peer_ip(resp)
                    status = resp.status_code
                    http_version = resp.http_version or "HTTP/1.1"
                    raw_headers = {k.lower(): v for k, v in resp.headers.items()}

                if status in (301, 302, 303, 307, 308):
                    location = raw_headers.get("location")
                    if not location or hop >= max_hops:
                        elapsed = int((time.perf_counter() - started) * 1000)
                        return SafeFetchResult(
                            final_url=current_url,
                            status=status,
                            http_version=http_version,
                            headers=raw_headers,
                            redirect_chain=redirect_chain,
                            response_ms=elapsed,
                        )
                    canonical_base = f"{scheme}://{hostname}{path}"
                    next_url = urljoin(canonical_base, location)
                    redirect_chain.append({"url": current_url, "status": status})
                    current_url = next_url
                    continue

                elapsed = int((time.perf_counter() - started) * 1000)
                return SafeFetchResult(
                    final_url=current_url,
                    status=status,
                    http_version=http_version,
                    headers=raw_headers,
                    redirect_chain=redirect_chain,
                    response_ms=elapsed,
                )
    finally:
        if own_client:
            await http.aclose()

    raise ApiError("UPSTREAM_UNAVAILABLE", "Too many redirects while probing target.")


def _verify_peer_ip(resp: httpx.Response) -> None:
    """Defense-in-depth check on connected socket peer IP when exposed by httpcore."""
    stream = resp.extensions.get("network_stream")
    if stream is None:
        return
    try:
        server_addr = stream.get_extra_info("server_addr")
    except Exception:
        return
    if isinstance(server_addr, tuple) and server_addr:
        peer_ip = str(server_addr[0])
        if not is_public_ip(peer_ip):
            raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)
