import asyncio
import httpx
import pytest
import respx

from app.cache import cache_store
from app.domain import normalize_domain
from app.models import DomainInfo, ForgottenPageCurrent
from app.netsafe import SafeFetchResult
from app.services.timeline import _check_page_liveness, build_timeline_response
from app.sources.wayback import query_cdx


@pytest.mark.asyncio
async def test_wayback_cdx_handles_empty_and_header():
    with respx.mock:
        respx.get("https://web.archive.org/cdx/search/cdx").mock(
            return_value=httpx.Response(200, text="")
        )
        assert await query_cdx({"url": "empty.com"}) == []

    with respx.mock:
        respx.get("https://web.archive.org/cdx/search/cdx").mock(
            return_value=httpx.Response(200, json=[["timestamp", "original"]])
        )
        assert await query_cdx({"url": "headeronly.com"}) == []


@pytest.mark.asyncio
async def test_timeline_merge_and_forgotten_pages():
    cache_store.clear_memory()
    info = normalize_domain("swiggy.com")

    async def fake_cdx(params):
        pdict = dict(params)
        u = pdict["url"]
        if u == "swiggy.com":
            return [["20150101120000", "http://swiggy.com/", "200", "text/html"]]
        if u == "www.swiggy.com":
            return [
                ["20150101010000", "http://www.swiggy.com/", "200", "text/html"],
                ["20160202000000", "http://www.swiggy.com/", "200", "text/html"],
            ]
        # Forgotten pages
        return [
            ["http://swiggy.com/", "20150101000000"],
            ["http://swiggy.com/careers/", "20150301000000"],
            ["http://swiggy.com/Careers/", "20150401000000"],
            ["http://swiggy.com/Careers", "20150402000000"],
            ["http://swiggy.com/static/app.js", "20150301000000"],
            ["http://swiggy.com/STATIC/app.js", "20150301000000"],
            ["http://swiggy.com/_next/data/x", "20200101000000"],
            ["http://swiggy.com/old-promo", "20170601000000"],
            ["http://swiggy.com/about", "20160501000000"],
            ["http://swiggy.com/blog", "20180101000000"],
        ]

    async def fake_live(url: str, _host: str):
        if url.endswith("/Careers/"):
            return ForgottenPageCurrent(
                state="gone",
                status=410,
                location=None,
                checked_at="2026-01-01T00:00:00Z",
            )
        if url.endswith("/Careers"):
            return ForgottenPageCurrent(
                state="alive",
                status=200,
                location=None,
                checked_at="2026-01-01T00:00:00Z",
            )
        if url.endswith("/careers/"):
            return ForgottenPageCurrent(
                state="redirected",
                status=301,
                location="https://careers.swiggy.com/",
                checked_at="2026-01-01T00:00:00Z",
            )
        if url.endswith("/old-promo"):
            return ForgottenPageCurrent(
                state="gone", status=404, location=None, checked_at="2026-01-01T00:00:00Z"
            )
        if url.endswith("/about"):
            return ForgottenPageCurrent(
                state="blocked", status=403, location=None, checked_at="2026-01-01T00:00:00Z"
            )
        return ForgottenPageCurrent(
            state="alive", status=200, location=None, checked_at="2026-01-01T00:00:00Z"
        )

    resp, miss = await build_timeline_response(info, cdx_fn=fake_cdx, liveness_fn=fake_live)
    assert miss is True
    assert [s.year for s in resp.snapshots] == [2015, 2016]
    # Apex preferred over www in 2015
    assert resp.snapshots[0].original == "http://swiggy.com/"
    assert resp.snapshots[0].replay_url.endswith("if_/http://swiggy.com/")

    paths = [fp.path for fp in resp.forgotten_pages]
    assert "/careers/" in paths
    assert "/Careers/" in paths
    assert "/Careers" in paths
    assert "/old-promo" in paths
    assert "/static/app.js" not in paths
    assert "/STATIC/app.js" not in paths
    assert "/_next/data/x" not in paths
    by_path = {fp.path: fp for fp in resp.forgotten_pages}
    assert by_path["/careers/"].current is not None
    assert by_path["/careers/"].current.state == "redirected"
    assert by_path["/Careers/"].url == "https://swiggy.com/Careers/"
    assert by_path["/Careers/"].archive_url.endswith("/http://swiggy.com/Careers/")
    assert by_path["/Careers/"].current is not None
    assert by_path["/Careers"].current is not None
    assert by_path["/Careers"].current.state == "alive"
    assert by_path["/old-promo"].current is not None
    assert by_path["/old-promo"].current.state == "gone"
    assert "Contains a commonly useful section name" in by_path["/careers/"].score_reasons
    assert "Archived at least 10 years ago" in by_path["/careers/"].score_reasons
    assert resp.stats.paths_checked <= 12
    assert by_path["/about"].current is not None
    assert by_path["/about"].current.state == "blocked"


@pytest.mark.asyncio
async def test_wayback_snapshot_and_path_queries_start_concurrently():
    cache_store.clear_memory()
    info = DomainInfo(
        input="www.example.com",
        host="www.example.com",
        registrable="example.com",
        display="www.example.com",
    )
    targets: set[str] = set()
    both_started = asyncio.Event()

    async def fake_cdx(params):
        target = dict(params)["url"]
        targets.add(target)
        if len(targets) == 2:
            both_started.set()
        await asyncio.wait_for(both_started.wait(), timeout=0.5)
        if target.endswith("/*"):
            return []
        return [["20200101000000", "https://www.example.com/", "200", "text/html"]]

    response, cache_miss = await build_timeline_response(
        info,
        cdx_fn=fake_cdx,
        liveness_fn=lambda _url, _host: None,  # No forgotten paths means no liveness checks.
    )

    assert cache_miss is True
    assert targets == {"www.example.com", "www.example.com/*"}
    assert [snapshot.year for snapshot in response.snapshots] == [2020]


@pytest.mark.asyncio
async def test_check_page_liveness_traces_same_domain_chain_and_marks_cross_host_incomplete():
    async def fake_same_domain_fetch(url: str, **_kwargs):
        if url == "https://swiggy.com/old-jobs":
            return SafeFetchResult(
                final_url=url,
                status=301,
                http_version="HTTP/2",
                headers={"location": "/careers"},
                redirect_chain=[],
                response_ms=20,
            )
        if url == "https://swiggy.com/careers":
            return SafeFetchResult(
                final_url=url,
                status=302,
                http_version="HTTP/2",
                headers={"location": "https://careers.swiggy.com/openings"},
                redirect_chain=[],
                response_ms=20,
            )
        return SafeFetchResult(
            final_url=url,
            status=200,
            http_version="HTTP/2",
            headers={},
            redirect_chain=[],
            response_ms=20,
        )

    complete = await _check_page_liveness(
        "https://swiggy.com/old-jobs",
        "swiggy.com",
        fetch_fn=fake_same_domain_fetch,
    )
    assert complete.state == "redirected"
    assert complete.status == 200
    assert complete.chain_complete is True
    assert complete.final_url == "https://careers.swiggy.com/openings"
    assert [(h.url, h.status) for h in complete.redirect_chain] == [
        ("https://swiggy.com/old-jobs", 301),
        ("https://swiggy.com/careers", 302),
    ]

    async def fake_external_fetch(url: str, **_kwargs):
        return SafeFetchResult(
            final_url=url,
            status=301,
            http_version="HTTP/2",
            headers={"location": "https://external.example/landing"},
            redirect_chain=[],
            response_ms=15,
        )

    external = await _check_page_liveness(
        "https://swiggy.com/partner",
        "swiggy.com",
        fetch_fn=fake_external_fetch,
    )
    assert external.state == "redirected"
    assert external.chain_complete is False
    assert external.location == "https://external.example/landing"
    assert external.final_url is None
    assert "leaves the target domain" in (external.incomplete_reason or "")


@pytest.mark.asyncio
async def test_timeline_fast_mode_skips_path_crawl_and_preserves_digest():
    cache_store.clear_memory()
    info = normalize_domain("digesttest.com")
    calls: list[str] = []

    async def fake_cdx(params):
        pdict = dict(params)
        calls.append(pdict["url"])
        if pdict["url"] == "digesttest.com":
            return [
                ["20240101000000", "https://digesttest.com/", "200", "text/html", "HASH_SAME"],
                ["20250101000000", "https://digesttest.com/", "200", "text/html", "HASH_SAME"],
            ]
        return []

    async def fail_if_called(*_args, **_kwargs):
        raise AssertionError("liveness_fn must not run when include_paths=False")

    resp, miss = await build_timeline_response(
        info,
        include_paths=False,
        cdx_fn=fake_cdx,
        liveness_fn=fail_if_called,
    )
    assert miss is True
    assert "digesttest.com/*" not in calls
    assert resp.forgotten_pages == []
    assert [s.digest for s in resp.snapshots] == ["HASH_SAME", "HASH_SAME"]
