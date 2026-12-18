from __future__ import annotations

import re

from .models import Bucket, NodeStatus

INTERNAL_KEYWORDS: frozenset[str] = frozenset(
    {
        "dev",
        "develop",
        "development",
        "staging",
        "stage",
        "stg",
        "beta",
        "alpha",
        "test",
        "testing",
        "qa",
        "uat",
        "preprod",
        "pre",
        "sandbox",
        "demo",
        "canary",
        "preview",
        "internal",
        "intranet",
        "admin",
        "vpn",
        "jenkins",
        "ci",
        "gitlab",
        "git",
        "jira",
        "wiki",
        "grafana",
        "kibana",
        "sentry",
        "monitor",
        "staff",
        "corp",
        "lab",
        "labs",
        "poc",
        "tmp",
        "old",
        "backup",
    }
)

INFRA_KEYWORDS: frozenset[str] = frozenset(
    {
        "api",
        "apis",
        "gateway",
        "gw",
        "cdn",
        "static",
        "assets",
        "img",
        "images",
        "media",
        "files",
        "download",
        "downloads",
        "mail",
        "smtp",
        "imap",
        "pop",
        "mx",
        "email",
        "webmail",
        "ns",
        "dns",
        "autodiscover",
        "autoconfig",
        "lyncdiscover",
        "sip",
        "ftp",
        "sftp",
        "ssh",
        "rpc",
        "graphql",
        "ws",
        "wss",
        "socket",
        "push",
        "edge",
        "proxy",
        "lb",
        "origin",
        "cache",
        "db",
        "redis",
        "kafka",
        "status",
        "metrics",
        "logs",
        "auth",
        "sso",
        "login",
        "id",
        "oauth",
        "accounts",
        "idp",
        "cname",
        "sendgrid",
        "mailgun",
        "em",
    }
)

CUSTOMER_KEYWORDS: frozenset[str] = frozenset(
    {
        "www",
        "app",
        "apps",
        "web",
        "m",
        "mobile",
        "shop",
        "store",
        "pay",
        "payments",
        "checkout",
        "cart",
        "billing",
        "buy",
        "order",
        "orders",
        "my",
        "portal",
        "dashboard",
        "home",
        "help",
        "support",
        "docs",
        "doc",
        "blog",
        "news",
        "careers",
        "jobs",
        "about",
        "learn",
        "community",
        "forum",
        "partners",
        "partner",
        "developers",
        "developer",
        "dev-portal",
        "promo",
        "offers",
        "deals",
        "events",
        "press",
        "investors",
        "ir",
        "go",
        "link",
        "links",
        "shortlink",
    }
)

_SPLIT_RE = re.compile(r"[-_]+")
_TRAILING_DIGITS_RE = re.compile(r"\d+$")


def tokenize_label(label: str) -> list[str]:
    """Tokenize left-hand subdomain label per PRD §6.3."""
    tokens: list[str] = []
    for dot_part in label.lower().split("."):
        if not dot_part:
            continue
        if dot_part == "dev-portal":
            tokens.append("dev-portal")
            continue
        for sub in _SPLIT_RE.split(dot_part):
            if not sub:
                continue
            stripped = _TRAILING_DIGITS_RE.sub("", sub)
            if stripped:
                tokens.append(stripped)
            elif sub:
                tokens.append(sub)
    return tokens


def _exact_match(tokens: list[str], keywords: frozenset[str]) -> bool:
    return any(tok in keywords for tok in tokens)


def _prefix_match(tokens: list[str], keywords: frozenset[str]) -> bool:
    return any(
        len(tok) >= 4 and any(tok.startswith(kw) for kw in keywords if len(kw) >= 4)
        for tok in tokens
    )


def classify_keyword_bucket(label: str) -> Bucket:
    """Classify a subdomain label by keyword precedence: internal > infra > customer > other."""
    if label == "@":
        return "root"
    tokens = tokenize_label(label)
    # Check exact matches first (so e.g. 'developers' hits customer rather than 'develop' prefix)
    if _exact_match(tokens, INTERNAL_KEYWORDS):
        return "internal"
    if _exact_match(tokens, INFRA_KEYWORDS):
        return "infra"
    if _exact_match(tokens, CUSTOMER_KEYWORDS):
        return "customer"
    if _prefix_match(tokens, INTERNAL_KEYWORDS):
        return "internal"
    if _prefix_match(tokens, INFRA_KEYWORDS):
        return "infra"
    if _prefix_match(tokens, CUSTOMER_KEYWORDS):
        return "customer"
    return "other"


def classify_node(
    *,
    is_root: bool,
    label: str,
    resolves: bool | None,
    dns_wildcard: bool,
) -> tuple[Bucket, NodeStatus]:
    """Apply PRD §6.3 classification precedence (root -> ghost -> keyword -> other)."""
    if is_root:
        return "root", ("active" if resolves else "unknown")

    if resolves is False and not dns_wildcard:
        return "ghost", "ghost"

    bucket = classify_keyword_bucket(label)
    status: NodeStatus = "active" if resolves is True else "unknown"
    return bucket, status
