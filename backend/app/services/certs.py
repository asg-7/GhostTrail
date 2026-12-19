from __future__ import annotations

import asyncio
import logging
import secrets
import time
from collections import Counter
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Literal

import dns.asyncresolver
import dns.exception
import dns.resolver

from ..cache import cache_store
from ..classify import classify_keyword_bucket, classify_node
from ..config import get_settings
from ..domain import is_valid_hostname_label
from ..errors import ApiError
from ..models import (
    CertNode,
    CertsResponse,
    CertsSummary,
    CumulativeYearCount,
    DomainInfo,
    IssuerCount,
    NonRootBucket,
    OmittedSummary,
    YearsRange,
)
from ..sources.certspotter import fetch_certspotter_records
from ..sources.crtsh import RawCertRecord, stream_crtsh_records
from ..sources.crtsh_pg import fetch_crtsh_pg_records

logger = logging.getLogger("ghosttrail.certs")

crtsh_semaphore = asyncio.Semaphore(3)
dns_semaphore = asyncio.Semaphore(50)

_NON_ROOT_BUCKETS: tuple[NonRootBucket, ...] = (
    "customer",
    "internal",
    "infra",
    "ghost",
    "other",
)


@dataclass
class _NameAgg:
    fqdn: str
    first_seen: str
    last_not_after: str
    first_cert_id: int | None
    has_wildcard_cert: bool = False
    # Exact deduplication is safe here because each upstream source caps the
    # records returned for a domain (MAX_CERT_ROWS). Keeping all distinct keys
    # avoids silently inflating counts when duplicate rows occur after key 50.
    _dedup_keys: set[str] = field(default_factory=set)
    issuers: Counter[str] = field(default_factory=Counter)

    @property
    def cert_count(self) -> int:
        return len(self._dedup_keys)

    def add_cert(
        self,
        *,
        dedup_key: str,
        cert_id: int | None,
        issuer: str,
        not_before: str,
        not_after: str,
        is_wildcard: bool,
    ) -> None:
        if dedup_key not in self._dedup_keys:
            self._dedup_keys.add(dedup_key)
            self.issuers[issuer] += 1

        if not_before < self.first_seen:
            self.first_seen = not_before
            self.first_cert_id = cert_id
        elif not_before == self.first_seen and self.first_cert_id is None and cert_id is not None:
            self.first_cert_id = cert_id

        if not_after > self.last_not_after:
            self.last_not_after = not_after

        if is_wildcard:
            self.has_wildcard_cert = True


def _parse_year(date_str: str, fallback: int) -> int:
    try:
        return int(date_str[:4])
    except (ValueError, TypeError):
        return fallback


def _label_for(fqdn: str, root_host: str) -> str:
    if fqdn == root_host:
        return "@"
    suffix = f".{root_host}"
    if fqdn.endswith(suffix):
        return fqdn[: -len(suffix)]
    return fqdn


def _nearest_parent(fqdn: str, root_host: str, present: set[str]) -> str:
    parts = fqdn.split(".")
    for i in range(1, len(parts) - 1):
        cand = ".".join(parts[i:])
        if (
            cand != fqdn
            and cand in present
            and (cand == root_host or cand.endswith(f".{root_host}"))
        ):
            return cand
    return root_host


def _make_dns_resolver() -> dns.asyncresolver.Resolver:
    resolver = dns.asyncresolver.Resolver(configure=False)
    resolver.nameservers = ["1.1.1.1", "8.8.8.8"]
    resolver.timeout = 2.0
    resolver.lifetime = 3.0
    return resolver


async def _resolve_single(
    resolver: dns.asyncresolver.Resolver, fqdn: str, deadline: float
) -> bool | None:
    if time.monotonic() >= deadline:
        return None
    async with dns_semaphore:
        if time.monotonic() >= deadline:
            return None

        async def _query_rtype(rtype: str) -> str:
            try:
                ans = await resolver.resolve(fqdn, rtype)
                return "ok" if len(ans) > 0 else "neg"
            except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
                return "neg"
            except (dns.exception.Timeout, dns.resolver.NoNameservers, dns.exception.DNSException):
                return "err"

        outcomes = await asyncio.gather(*(_query_rtype(rt) for rt in ("A", "AAAA", "CNAME")))
        if "ok" in outcomes:
            return True
        if "neg" in outcomes and "err" not in outcomes:
            return False
        if "neg" in outcomes and outcomes.count("neg") >= 2:
            return False
        return None


async def check_dns_liveness(
    root_host: str, fqdns: list[str], *, budget_s: float = 4.5
) -> tuple[bool, dict[str, bool | None]]:
    """Check wildcard DNS and per-subdomain resolution concurrently within a tight budget."""
    settings = get_settings()
    if not settings.dns_check_enabled or not fqdns:
        return False, {f: None for f in fqdns}

    resolver = _make_dns_resolver()
    deadline = time.monotonic() + budget_s

    probe_host = f"gt-probe-{secrets.token_hex(4)}.{root_host}"
    wildcard_task = asyncio.create_task(_resolve_single(resolver, probe_host, deadline))
    sub_tasks = [asyncio.create_task(_resolve_single(resolver, fqdn, deadline)) for fqdn in fqdns]

    wildcard_hit = await wildcard_task
    if wildcard_hit is True:
        for t in sub_tasks:
            t.cancel()
        await asyncio.gather(*sub_tasks, return_exceptions=True)
        return True, {f: None for f in fqdns}

    results = await asyncio.gather(*sub_tasks, return_exceptions=True)
    resolved_map: dict[str, bool | None] = {}
    for fqdn, res in zip(fqdns, results, strict=True):
        resolved_map[fqdn] = None if isinstance(res, BaseException) else res
    return False, resolved_map


def _aggregate_records(
    root_host: str, records: list[RawCertRecord]
) -> tuple[dict[str, _NameAgg], int]:
    aggs: dict[str, _NameAgg] = {}
    total_certs_seen = len(records)

    for rec in records:
        seen_in_rec: set[str] = set()
        for raw_name in rec.names:
            for line in raw_name.splitlines():
                name = line.strip().lower().rstrip(".")
                if not name:
                    continue
                is_wildcard = False
                if name.startswith("*."):
                    is_wildcard = True
                    name = name[2:]
                if "*" in name or "@" in name or any(ch.isspace() for ch in name):
                    continue
                if "." not in name:
                    continue
                labels = name.split(".")
                if not all(is_valid_hostname_label(lbl) for lbl in labels):
                    continue
                if name != root_host and not name.endswith(f".{root_host}"):
                    continue
                if name in seen_in_rec:
                    # Still mark wildcard flag if same record names both *.x and x
                    if is_wildcard and name in aggs:
                        aggs[name].has_wildcard_cert = True
                    continue
                seen_in_rec.add(name)

                existing = aggs.get(name)
                if existing is None:
                    existing = _NameAgg(
                        fqdn=name,
                        first_seen=rec.not_before,
                        last_not_after=rec.not_after,
                        first_cert_id=rec.cert_id,
                    )
                    aggs[name] = existing
                existing.add_cert(
                    dedup_key=rec.dedup_key,
                    cert_id=rec.cert_id,
                    issuer=rec.issuer_display,
                    not_before=rec.not_before,
                    not_after=rec.not_after,
                    is_wildcard=is_wildcard,
                )

    return aggs, total_certs_seen


async def _fetch_records_with_fallback(
    host: str,
    *,
    hedge_delay_s: float = 2.5,
    crtsh_fn=stream_crtsh_records,
    certspotter_fn=fetch_certspotter_records,
    crtsh_pg_fn=fetch_crtsh_pg_records,
) -> tuple[list[RawCertRecord], bool, Literal["crtsh", "certspotter", "crtsh_pg"]]:
    settings = get_settings()
    last_error: ApiError | None = None

    async def _run_crtsh() -> tuple[list[RawCertRecord], bool, Literal["crtsh", "certspotter", "crtsh_pg"]]:
        async with crtsh_semaphore:
            records, truncated = await crtsh_fn(host)
        return records, truncated, "crtsh"

    async def _run_certspotter() -> tuple[list[RawCertRecord], bool, Literal["crtsh", "certspotter", "crtsh_pg"]]:
        records, truncated = await certspotter_fn(host)
        return records, truncated, "certspotter"

    async def _run_pg() -> tuple[list[RawCertRecord], bool, Literal["crtsh", "certspotter", "crtsh_pg"]]:
        records, truncated = await crtsh_pg_fn(host)
        return records, truncated, "crtsh_pg"

    crtsh_task = asyncio.create_task(_run_crtsh())
    active_tasks: set[asyncio.Task[tuple[list[RawCertRecord], bool, Literal["crtsh", "certspotter", "crtsh_pg"]]]] = {
        crtsh_task
    }

    try:
        try:
            records, truncated, source = await asyncio.wait_for(
                asyncio.shield(crtsh_task), timeout=hedge_delay_s
            )
            return records, truncated, source
        except TimeoutError:
            logger.info("crt.sh hedged after %.1fs for %s; launching fallback sources", hedge_delay_s, host)
        except ApiError as exc:
            last_error = exc
            active_tasks.discard(crtsh_task)
            logger.warning("crt.sh failed for %s (%s); trying fallback sources", host, exc.code)

        active_tasks.add(asyncio.create_task(_run_certspotter()))
        if settings.crtsh_pg_enabled:
            active_tasks.add(asyncio.create_task(_run_pg()))

        while active_tasks:
            done, pending = await asyncio.wait(active_tasks, return_when=asyncio.FIRST_COMPLETED)
            active_tasks = set(pending)
            for finished in done:
                try:
                    return finished.result()
                except ApiError as exc:
                    last_error = exc
                    logger.warning("CT source failed for %s (%s)", host, exc.code)
    finally:
        for leftover in active_tasks:
            if not leftover.done():
                leftover.cancel()
        if active_tasks:
            await asyncio.gather(*active_tasks, return_exceptions=True)

    assert last_error is not None
    raise last_error


async def build_certs_response(
    domain_info: DomainInfo,
    *,
    dns_liveness_fn=check_dns_liveness,
    records_fetcher=_fetch_records_with_fallback,
) -> tuple[CertsResponse, bool]:
    """Compute or fetch cached CertsResponse. Returns (response, was_cache_miss)."""
    settings = get_settings()
    host = domain_info.host
    cache_key = f"certs:{host}"
    now = datetime.now(UTC)

    cached = await cache_store.get(cache_key)
    if cached is not None and cached.is_fresh(now):
        resp = CertsResponse.model_validate(
            {**cached.payload, "cache": cached.meta(hit=True, stale=False).model_dump()}
        )
        return resp, False

    neg = cache_store.get_negative(cache_key)
    if neg is not None:
        if cached is not None and cached.is_within_stale_window(now):
            resp = CertsResponse.model_validate(
                {**cached.payload, "cache": cached.meta(hit=True, stale=True).model_dump()}
            )
            return resp, False
        raise ApiError(
            neg.error_code,  # type: ignore[arg-type]
            neg.message,
            status_code=neg.status_code,
            retry_after_s=neg.retry_after_s,
        )

    async def _compute() -> CertsResponse:
        try:
            records, truncated, source = await records_fetcher(host)
        except ApiError as exc:
            if cached is not None and cached.is_within_stale_window(datetime.now(UTC)):
                return CertsResponse.model_validate(
                    {**cached.payload, "cache": cached.meta(hit=True, stale=True).model_dump()}
                )
            cache_store.set_negative(
                cache_key,
                error_code=exc.code,
                message=exc.message,
                status_code=exc.status_code,
                retry_after_s=exc.retry_after_s,
            )
            raise

        current_year = datetime.now(UTC).year
        aggs, total_certs_seen = _aggregate_records(host, records)

        # Empty certificate result
        if not aggs:
            today_str = datetime.now(UTC).date().isoformat()
            root_node = CertNode(
                id=host,
                fqdn=host,
                label="@",
                parent=None,
                bucket="root",
                first_seen=today_str,
                first_seen_year=current_year,
                last_not_after=today_str,
                cert_count=0,
                issuers=[],
                resolves=None,
                status="unknown",
                first_cert_id=None,
                has_wildcard_cert=False,
                evidence_origin="none",
            )
            empty_by_bucket: dict[NonRootBucket, int] = {b: 0 for b in _NON_ROOT_BUCKETS}
            payload = CertsResponse(
                domain=domain_info,
                generated_at=datetime.now(UTC).isoformat(),
                source=source,
                truncated=truncated,
                total_certs_seen=total_certs_seen,
                total_names_seen=0,
                dns_wildcard=False,
                years=YearsRange(first=None, last=current_year),
                summary=CertsSummary(
                    total_subdomains=0,
                    by_bucket=empty_by_bucket,
                    cumulative_by_year=[],
                    top_issuers=[],
                    wildcard_hosts=[],
                ),
                nodes=[root_node],
                omitted=OmittedSummary(count=0, by_bucket={}),
                cache=cached.meta(hit=False, stale=False)
                if cached
                else {
                    "hit": False,
                    "fetched_at": datetime.now(UTC).isoformat(),
                    "expires_at": datetime.now(UTC).isoformat(),
                    "stale": False,
                },
            ).model_dump()
            ttl = (
                timedelta(hours=1)
                if (truncated or source != "crtsh")
                else timedelta(days=7)
            )
            entry = await cache_store.set(
                key=cache_key, kind="certs", host=host, payload=payload, ttl=ttl
            )
            return CertsResponse.model_validate(
                {**entry.payload, "cache": entry.meta(hit=False, stale=False).model_dump()}
            )

        # Ensure root node exists. If the root itself had no certificate,
        # the displayed date range is inferred from descendant certificate records.
        root_was_inferred = host not in aggs
        if root_was_inferred:
            earliest_first = min(a.first_seen for a in aggs.values())
            latest_after = max(a.last_not_after for a in aggs.values())
            aggs[host] = _NameAgg(
                fqdn=host,
                first_seen=earliest_first,
                last_not_after=latest_after,
                first_cert_id=None,
            )

        non_root_aggs = [a for fqdn, a in aggs.items() if fqdn != host]
        total_names_seen = len(non_root_aggs)

        # Prioritize kept nodes up to MAX_NODES
        def _priority_key(agg: _NameAgg) -> tuple[int, str, int, str]:
            kb = classify_keyword_bucket(_label_for(agg.fqdn, host))
            is_kw = 0 if kb in ("customer", "internal", "infra") else 1
            return (is_kw, agg.first_seen, -agg.cert_count, agg.fqdn)

        sorted_non_root = sorted(non_root_aggs, key=_priority_key)
        max_nodes = max(1, settings.max_nodes)
        kept_non_root = sorted_non_root[:max_nodes]
        dropped_non_root = sorted_non_root[max_nodes:]

        # Order kept nodes by first_seen asc (root first)
        kept_non_root.sort(key=lambda a: (a.first_seen, a.fqdn))
        kept_fqdns = {host} | {a.fqdn for a in kept_non_root}

        # DNS liveness on kept nodes
        dns_wildcard, resolved_map = await dns_liveness_fn(
            host, [host, *[a.fqdn for a in kept_non_root]]
        )

        nodes: list[CertNode] = []
        by_bucket: dict[NonRootBucket, int] = {b: 0 for b in _NON_ROOT_BUCKETS}

        for agg in [aggs[host], *kept_non_root]:
            is_root = agg.fqdn == host
            label = _label_for(agg.fqdn, host)
            resolves = resolved_map.get(agg.fqdn)
            bucket, status = classify_node(
                is_root=is_root,
                label=label,
                resolves=resolves,
                dns_wildcard=dns_wildcard,
            )
            parent = None if is_root else _nearest_parent(agg.fqdn, host, kept_fqdns)
            first_yr = _parse_year(agg.first_seen, current_year)
            top_node_issuers = [name for name, _ in agg.issuers.most_common(3)]
            nodes.append(
                CertNode(
                    id=agg.fqdn,
                    fqdn=agg.fqdn,
                    label=label,
                    parent=parent,
                    bucket=bucket,
                    first_seen=agg.first_seen,
                    first_seen_year=first_yr,
                    last_not_after=agg.last_not_after,
                    cert_count=agg.cert_count,
                    issuers=top_node_issuers,
                    resolves=resolves,
                    status=status,
                    first_cert_id=agg.first_cert_id,
                    has_wildcard_cert=agg.has_wildcard_cert,
                    evidence_origin=(
                        "descendant_inferred" if is_root and root_was_inferred else "direct"
                    ),
                )
            )
            if bucket != "root":
                by_bucket[bucket] += 1

        omitted_by_bucket: Counter[str] = Counter()
        for agg in dropped_non_root:
            kb = classify_keyword_bucket(_label_for(agg.fqdn, host))
            omitted_by_bucket[kb] += 1
            if kb != "root":
                by_bucket[kb] += 1  # type: ignore[index]

        # cumulative_by_year includes all discovered non-root names (kept + omitted)
        # so cumulative counts match summary.total_subdomains.
        first_cert_year = min(
            [_parse_year(a.first_seen, current_year) for a in aggs.values()],
            default=current_year,
        )
        non_root_years = [_parse_year(a.first_seen, current_year) for a in non_root_aggs]
        cumulative_by_year: list[CumulativeYearCount] = []
        for yr in range(first_cert_year, current_year + 1):
            cumulative_by_year.append(
                CumulativeYearCount(year=yr, count=sum(1 for y in non_root_years if y <= yr))
            )

        global_issuers: Counter[str] = Counter()
        wildcard_hosts: list[str] = []
        for agg in aggs.values():
            global_issuers.update(agg.issuers)
            if agg.has_wildcard_cert:
                wildcard_hosts.append(agg.fqdn)
        wildcard_hosts.sort()

        resp_obj = CertsResponse(
            domain=domain_info,
            generated_at=datetime.now(UTC).isoformat(),
            source=source,
            truncated=truncated,
            total_certs_seen=total_certs_seen,
            total_names_seen=total_names_seen,
            dns_wildcard=dns_wildcard,
            years=YearsRange(first=first_cert_year, last=current_year),
            summary=CertsSummary(
                total_subdomains=len(kept_non_root) + len(dropped_non_root),
                by_bucket=by_bucket,
                cumulative_by_year=cumulative_by_year,
                top_issuers=[
                    IssuerCount(name=n, count=c) for n, c in global_issuers.most_common(6)
                ],
                wildcard_hosts=wildcard_hosts[:20],
            ),
            nodes=nodes,
            omitted=OmittedSummary(
                count=len(dropped_non_root),
                by_bucket=dict(omitted_by_bucket),
            ),
            cache={
                "hit": False,
                "fetched_at": datetime.now(UTC).isoformat(),
                "expires_at": datetime.now(UTC).isoformat(),
                "stale": False,
            },
        )
        ttl = timedelta(hours=1) if (truncated or source != "crtsh") else timedelta(days=7)
        entry = await cache_store.set(
            key=cache_key,
            kind="certs",
            host=host,
            payload=resp_obj.model_dump(),
            ttl=ttl,
        )
        return CertsResponse.model_validate(
            {**entry.payload, "cache": entry.meta(hit=False, stale=False).model_dump()}
        )

    result = await cache_store.run_single_flight(cache_key, _compute)
    return result, True
