import json
from pathlib import Path

import httpx
import pytest
import respx

from app.cache import cache_store
from app.domain import normalize_domain
from app.errors import ApiError
from app.services.certs import _aggregate_records, build_certs_response
from app.services.summary import build_summary_response
from app.sources.crtsh import RawCertRecord, stream_crtsh_records

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.mark.asyncio
async def test_crtsh_streaming_and_certs_pipeline():
    cache_store.clear_memory()
    fixture_bytes = (FIXTURES / "crtsh_swiggy.json").read_bytes()

    with respx.mock:
        respx.get("https://crt.sh/?q=%25.swiggy.com&output=json").mock(
            return_value=httpx.Response(200, content=fixture_bytes)
        )
        records, truncated = await stream_crtsh_records("swiggy.com")

    assert not truncated
    assert len(records) == 4

    async def fake_fetcher(_host: str):
        return records, False, "crtsh"

    async def fake_dns(_root: str, fqdns: list[str]):
        res_map = {
            f: f not in ("legacy-portal.swiggy.com", "xyz123.swiggy.com")
            for f in fqdns
        }
        return False, res_map

    info = normalize_domain("swiggy.com")
    resp, miss = await build_certs_response(
        info, dns_liveness_fn=fake_dns, records_fetcher=fake_fetcher
    )
    assert miss is True
    assert resp.source == "crtsh"
    assert resp.truncated is False
    assert resp.years.first == 2016
    # Root + www, api, eu, api.eu, staging-api, legacy-portal, xyz123 (otherdomain.com excluded)
    by_id = {n.id: n for n in resp.nodes}
    assert "otherdomain.com" not in by_id
    assert by_id["swiggy.com"].bucket == "root"
    assert by_id["swiggy.com"].cert_count == 1  # precert/final deduped by serial abc1001
    assert by_id["swiggy.com"].first_seen == "2016-05-10"
    assert by_id["swiggy.com"].evidence_origin == "direct"
    assert by_id["www.swiggy.com"].bucket == "customer"
    assert by_id["api.eu.swiggy.com"].parent == "eu.swiggy.com"
    assert by_id["eu.swiggy.com"].has_wildcard_cert is True
    assert by_id["staging-api.swiggy.com"].bucket == "internal"
    assert by_id["legacy-portal.swiggy.com"].bucket == "ghost"
    assert by_id["legacy-portal.swiggy.com"].status == "ghost"
    assert by_id["xyz123.swiggy.com"].bucket == "ghost"
    assert resp.summary.cumulative_by_year[0].year == 2016
    assert resp.summary.cumulative_by_year[0].count == 2  # www + api
    assert "eu.swiggy.com" in resp.summary.wildcard_hosts

    # Summary endpoint works cache-only
    summary = await build_summary_response(info)
    assert summary.first_cert_year == 2016
    assert summary.subdomains_now == resp.summary.total_subdomains


def test_certificate_deduplication_remains_exact_after_50_unique_keys():
    unique_records = [
        RawCertRecord(
            cert_id=i,
            dedup_key=f"serial-{i}",
            issuer_display="Let's Encrypt",
            names=["api.example.com"],
            not_before="2020-01-01",
            not_after="2021-01-01",
        )
        for i in range(60)
    ]

    # Repeated records after the former 50-key retention limit must not be
    # counted again, and must not inflate the issuer distribution.
    records = [*unique_records, *unique_records[50:], unique_records[0], unique_records[49]]

    aggs, total_certs_seen = _aggregate_records("example.com", records)
    api = aggs["api.example.com"]

    assert total_certs_seen == 72
    assert api.cert_count == 60
    assert sum(api.issuers.values()) == 60
    assert api.issuers["Let's Encrypt"] == 60


@pytest.mark.asyncio
async def test_certs_node_cap_2000_to_600():
    cache_store.clear_memory()
    records = [
        RawCertRecord(
            cert_id=i,
            dedup_key=str(i),
            issuer_display="Let's Encrypt",
            names=[f"n{i}.captest.com"],
            not_before="2020-01-01",
            not_after="2020-04-01",
        )
        for i in range(2000)
    ]

    async def fake_fetcher(_host: str):
        return records, False, "crtsh"

    async def fake_dns(_root: str, fqdns: list[str]):
        return False, {f: True for f in fqdns}

    info = normalize_domain("captest.com")
    resp, _ = await build_certs_response(
        info, dns_liveness_fn=fake_dns, records_fetcher=fake_fetcher
    )
    assert len(resp.nodes) == 601  # root + 600
    assert resp.omitted.count == 1400
    assert resp.summary.total_subdomains == 2000


@pytest.mark.asyncio
async def test_certs_fallback_chain_and_stale_cache():
    cache_store.clear_memory()
    cs_bytes = (FIXTURES / "certspotter_example.json").read_bytes()

    with respx.mock:
        respx.get("https://crt.sh/?q=%25.example.com&output=json").mock(
            return_value=httpx.Response(502)
        )
        respx.get(url__startswith="https://api.certspotter.com/v1/issuances").mock(
            return_value=httpx.Response(200, content=cs_bytes)
        )
        info = normalize_domain("example.com")

        async def fake_dns(_root: str, fqdns: list[str]):
            return False, {f: True for f in fqdns}

        resp, _ = await build_certs_response(info, dns_liveness_fn=fake_dns)
        assert resp.source == "certspotter"
        assert resp.summary.total_subdomains == 2

    # Summary missing domain returns NOT_CACHED
    with pytest.raises(ApiError) as exc_info:
        await build_summary_response(normalize_domain("uncached-domain.org"))
    assert exc_info.value.code == "NOT_CACHED"


@pytest.mark.asyncio
async def test_crtsh_byte_cap_truncation():
    rows = [
        {
            "id": i,
            "issuer_name": "O=Let's Encrypt",
            "common_name": f"sub{i}.big.com",
            "name_value": f"sub{i}.big.com",
            "not_before": "2022-01-01T00:00:00",
            "not_after": "2022-04-01T00:00:00",
        }
        for i in range(50)
    ]
    payload = json.dumps(rows).encode("utf-8")
    with respx.mock:
        respx.get("https://crt.sh/?q=%25.big.com&output=json").mock(
            return_value=httpx.Response(200, content=payload)
        )
        records, truncated = await stream_crtsh_records("big.com", max_rows=10)
    assert truncated is True
    assert len(records) == 10

@pytest.mark.asyncio
async def test_synthetic_root_dates_are_marked_as_descendant_inferred():
    cache_store.clear_memory()
    records = [
        RawCertRecord(
            cert_id=101,
            dedup_key="api-only-cert",
            issuer_display="Let's Encrypt",
            names=["api.example.com"],
            not_before="2021-02-03",
            not_after="2022-02-03",
        )
    ]

    async def fake_fetcher(_host: str):
        return records, False, "crtsh"

    async def fake_dns(_root: str, fqdns: list[str]):
        return False, {fqdn: True for fqdn in fqdns}

    response, _ = await build_certs_response(
        normalize_domain("example.com"),
        dns_liveness_fn=fake_dns,
        records_fetcher=fake_fetcher,
    )
    nodes = {node.fqdn: node for node in response.nodes}

    root = nodes["example.com"]
    assert root.evidence_origin == "descendant_inferred"
    assert root.first_seen == "2021-02-03"
    assert root.last_not_after == "2022-02-03"
    assert root.first_cert_id is None
    assert nodes["api.example.com"].evidence_origin == "direct"


@pytest.mark.asyncio
async def test_hedged_ct_fallback_beats_slow_crtsh():
    import asyncio
    from app.services.certs import _fetch_records_with_fallback

    async def slow_crtsh(_host: str):
        await asyncio.sleep(2.0)
        return [], False

    fast_record = RawCertRecord(
        cert_id=501,
        dedup_key="cs-fast",
        issuer_display="Let's Encrypt",
        names=["example.com"],
        not_before="2023-01-01",
        not_after="2024-01-01",
    )

    async def fast_certspotter(_host: str):
        return [fast_record], False

    records, truncated, source = await _fetch_records_with_fallback(
        "example.com",
        hedge_delay_s=0.05,
        crtsh_fn=slow_crtsh,
        certspotter_fn=fast_certspotter,
    )
    assert source == "certspotter"
    assert truncated is False
    assert len(records) == 1
    assert records[0].dedup_key == "cs-fast"
