from __future__ import annotations

import ipaddress
import re

import tldextract

from .config import get_settings
from .errors import ApiError
from .models import DomainInfo

MAX_INPUT_LEN = 300
MAX_DOMAIN_LEN = 253

_SCHEME_RE = re.compile(r"^[a-z][a-z0-9+.-]*://", re.IGNORECASE)
_LABEL_RE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
_HEX_OR_DEC_IP_RE = re.compile(r"^(0x[0-9a-f]+|\d+|0[0-7]+)$", re.IGNORECASE)

RESERVED_SUFFIXES = (
    ".local",
    ".internal",
    ".lan",
    ".home",
    ".home.arpa",
    ".localdomain",
    ".test",
    ".invalid",
    ".onion",
    ".corp",
    ".intranet",
)

_TLD_EXTRACTOR = tldextract.TLDExtract(suffix_list_urls=(), cache_dir=None)

INVALID_DOMAIN_MSG = (
    "That doesn't look like a public domain. Try something like swiggy.com."
)
PRIVATE_DOMAIN_MSG = (
    "GhostTrail only looks at public domains — not IP addresses or private networks."
)


def is_valid_hostname_label(label: str) -> bool:
    """Validate a single DNS hostname label (1-63 ASCII chars)."""
    return 1 <= len(label) <= 63 and bool(_LABEL_RE.match(label))


def _looks_like_ip_literal(candidate: str) -> bool:
    """Detect IPv4, IPv6 (bracketed or raw), and integer/hex/octal IP representations."""
    stripped = candidate.strip("[]")
    try:
        ipaddress.ip_address(stripped)
        return True
    except ValueError:
        pass

    if _HEX_OR_DEC_IP_RE.match(stripped):
        return True

    # Dotted numeric forms like 0177.0.0.1 or 0x7f.0.0.1 or 127.1
    parts = stripped.split(".")
    return bool(2 <= len(parts) <= 4 and all(_HEX_OR_DEC_IP_RE.match(p) for p in parts))


def normalize_domain(raw: str, *, blocklist: set[str] | None = None) -> DomainInfo:
    """Normalize and validate user domain input per PRD §6.2."""
    if not isinstance(raw, str) or len(raw) > MAX_INPUT_LEN:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    original_input = raw
    cleaned = raw.strip().lower()
    if not cleaned:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    # 1. Strip scheme, path/query/fragment, userinfo, port, trailing dots
    cleaned = _SCHEME_RE.sub("", cleaned)
    for sep in ("/", "?", "#"):
        if sep in cleaned:
            cleaned = cleaned.split(sep, 1)[0]

    if "@" in cleaned:
        cleaned = cleaned.rsplit("@", 1)[-1]

    # Reject raw IPv6 bracketed literals early before stripping :port
    if cleaned.startswith("[") or cleaned.count(":") > 1:
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    if ":" in cleaned:
        host_part, port_part = cleaned.rsplit(":", 1)
        if not port_part.isdigit():
            raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)
        cleaned = host_part

    cleaned = cleaned.rstrip(".")
    if not cleaned:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    # 2. Strip a single leading www.
    if cleaned.startswith("www."):
        cleaned = cleaned[4:]

    if not cleaned:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    if cleaned == "localhost" or cleaned.endswith(".localhost") or _looks_like_ip_literal(cleaned):
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    for suffix in RESERVED_SUFFIXES:
        if cleaned == suffix.lstrip(".") or cleaned.endswith(suffix):
            raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    # 3. IDNA encoding
    display_form = cleaned
    try:
        ascii_host = cleaned.encode("idna").decode("ascii").lower()
    except UnicodeError as exc:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG) from exc

    if any(ord(ch) > 127 for ch in ascii_host):
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    # If the user entered punycode, keep Unicode display when decodable
    if all(ord(ch) < 128 for ch in display_form) and "xn--" in ascii_host:
        try:
            decoded = ascii_host.encode("ascii").decode("idna")
            if decoded:
                display_form = decoded
        except UnicodeError:
            display_form = ascii_host

    # 4. Validate length, labels, dot, and public suffix
    if len(ascii_host) > MAX_DOMAIN_LEN or "." not in ascii_host:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    labels = ascii_host.split(".")
    if not all(is_valid_hostname_label(lbl) for lbl in labels):
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    if _looks_like_ip_literal(ascii_host):
        raise ApiError("INVALID_DOMAIN", PRIVATE_DOMAIN_MSG)

    ext = _TLD_EXTRACTOR(ascii_host)
    if not ext.domain or not ext.suffix:
        raise ApiError("INVALID_DOMAIN", INVALID_DOMAIN_MSG)

    registrable = f"{ext.domain}.{ext.suffix}".lower()

    # 6. Blocklist check
    active_blocklist = blocklist if blocklist is not None else get_settings().blocklist_set
    if registrable in active_blocklist or ascii_host in active_blocklist:
        raise ApiError(
            "BLOCKED_DOMAIN",
            "This domain is currently unavailable on GhostTrail.",
        )

    return DomainInfo(
        input=original_input,
        host=ascii_host,
        registrable=registrable,
        display=display_form,
    )
