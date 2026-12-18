import pytest

from app.domain import normalize_domain
from app.errors import ApiError


@pytest.mark.parametrize(
    ("raw", "expected_host", "expected_registrable", "expected_display"),
    [
        ("swiggy.com", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("SWIGGY.COM", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("  swiggy.com  ", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("swiggy.com.", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("https://swiggy.com", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("http://swiggy.com/", "swiggy.com", "swiggy.com", "swiggy.com"),
        (
            "https://www.swiggy.com/restaurants?city=blr#top",
            "swiggy.com",
            "swiggy.com",
            "swiggy.com",
        ),
        ("http://www.swiggy.com:8080/path", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("https://user:pass@swiggy.com:443/home", "swiggy.com", "swiggy.com", "swiggy.com"),
        ("ftp://files.example.com/pub", "files.example.com", "example.com", "files.example.com"),
        ("www.example.com", "example.com", "example.com", "example.com"),
        ("www.blog.example.co.uk", "blog.example.co.uk", "example.co.uk", "blog.example.co.uk"),
        ("api.eu.swiggy.com", "api.eu.swiggy.com", "swiggy.com", "api.eu.swiggy.com"),
        ("a-1.b-2.example.com", "a-1.b-2.example.com", "example.com", "a-1.b-2.example.com"),
        ("bücher.de", "xn--bcher-kva.de", "xn--bcher-kva.de", "bücher.de"),
        ("https://Bücher.DE/shop", "xn--bcher-kva.de", "xn--bcher-kva.de", "bücher.de"),
        ("xn--bcher-kva.de", "xn--bcher-kva.de", "xn--bcher-kva.de", "bücher.de"),
        ("münchen.example.org", "xn--mnchen-3ya.example.org", "example.org", "münchen.example.org"),
        ("1.example.com", "1.example.com", "example.com", "1.example.com"),
        ("a.b.c.d.github.io", "a.b.c.d.github.io", "github.io", "a.b.c.d.github.io"),
        ("sub.nytimes.com?utm=1#frag", "sub.nytimes.com", "nytimes.com", "sub.nytimes.com"),
        ("example.com:443", "example.com", "example.com", "example.com"),
        ("example.com#section", "example.com", "example.com", "example.com"),
        ("example.com?foo=bar", "example.com", "example.com", "example.com"),
    ],
)
def test_normalize_domain_valid(raw, expected_host, expected_registrable, expected_display):
    info = normalize_domain(raw, blocklist=set())
    assert info.input == raw
    assert info.host == expected_host
    assert info.registrable == expected_registrable
    assert info.display == expected_display


@pytest.mark.parametrize(
    "raw",
    [
        "",
        "   ",
        "notadomain",
        "localhost",
        "http://localhost:3000",
        "sub.localhost",
        "127.0.0.1",
        "http://127.0.0.1:8080/admin",
        "192.168.1.1",
        "10.0.0.1",
        "169.254.169.254",
        "0x7f000001",
        "2130706433",
        "0177.0.0.1",
        "127.1",
        "[::1]",
        "::1",
        "http://[::1]:8000/",
        "2001:db8::1",
        "printer.local",
        "db.internal",
        "nas.lan",
        "router.home",
        "box.home.arpa",
        "dev.localdomain",
        "staging.test",
        "bad.invalid",
        "hidden.onion",
        "hr.corp",
        "portal.intranet",
        "-bad.example.com",
        "bad-.example.com",
        "bad_label.example.com",
        "bad..example.com",
        "a" * 64 + ".example.com",
        ("a." * 128) + "com",
        "x" * 301,
        "example.notarealtld999",
        "https://example.com:notaport",
        "user@",
        "www.",
    ],
)
def test_normalize_domain_invalid(raw):
    with pytest.raises(ApiError) as exc_info:
        normalize_domain(raw, blocklist=set())
    assert exc_info.value.code == "INVALID_DOMAIN"
    assert exc_info.value.status_code == 400


def test_normalize_domain_blocklist():
    with pytest.raises(ApiError) as exc_info:
        normalize_domain("sub.blocked.com", blocklist={"blocked.com"})
    assert exc_info.value.code == "BLOCKED_DOMAIN"
    assert exc_info.value.status_code == 403
