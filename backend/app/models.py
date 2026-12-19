from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Bucket = Literal["root", "customer", "internal", "infra", "ghost", "other"]
NonRootBucket = Literal["customer", "internal", "infra", "ghost", "other"]
NodeStatus = Literal["active", "ghost", "unknown"]
PageState = Literal["alive", "redirected", "gone", "blocked", "error"]
ErrorCode = Literal[
    "INVALID_DOMAIN",
    "BLOCKED_DOMAIN",
    "RATE_LIMITED",
    "UPSTREAM_TIMEOUT",
    "UPSTREAM_UNAVAILABLE",
    "UPSTREAM_BAD_DATA",
    "NOT_CACHED",
    "INTERNAL",
]


class DomainInfo(BaseModel):
    input: str
    host: str
    registrable: str
    display: str


class CacheMeta(BaseModel):
    hit: bool
    fetched_at: str
    expires_at: str
    stale: bool


class ApiErrorDetail(BaseModel):
    code: ErrorCode
    message: str
    retry_after_s: int | None = None
    detail: str | None = None


class ApiErrorBody(BaseModel):
    error: ApiErrorDetail


class CertNode(BaseModel):
    id: str
    fqdn: str
    label: str
    parent: str | None
    bucket: Bucket
    first_seen: str
    first_seen_year: int
    last_not_after: str
    cert_count: int
    issuers: list[str]
    resolves: bool | None
    status: NodeStatus
    first_cert_id: int | None
    has_wildcard_cert: bool
    evidence_origin: Literal["direct", "descendant_inferred", "none"] | None = None


class YearsRange(BaseModel):
    first: int | None
    last: int


class CumulativeYearCount(BaseModel):
    year: int
    count: int


class IssuerCount(BaseModel):
    name: str
    count: int


class CertsSummary(BaseModel):
    total_subdomains: int
    by_bucket: dict[NonRootBucket, int]
    cumulative_by_year: list[CumulativeYearCount]
    top_issuers: list[IssuerCount]
    wildcard_hosts: list[str]


class OmittedSummary(BaseModel):
    count: int
    by_bucket: dict[str, int]


class CertsResponse(BaseModel):
    domain: DomainInfo
    generated_at: str
    source: Literal["crtsh", "certspotter", "crtsh_pg"]
    truncated: bool
    total_certs_seen: int
    total_names_seen: int
    dns_wildcard: bool
    years: YearsRange
    summary: CertsSummary
    nodes: list[CertNode]
    omitted: OmittedSummary
    cache: CacheMeta


class Snapshot(BaseModel):
    year: int
    timestamp: str
    original: str
    statuscode: Literal[200] = 200
    digest: str | None = None
    replay_url: str
    archive_url: str


class ForgottenPageCurrent(BaseModel):
    state: PageState
    status: int | None
    location: str | None
    final_url: str | None = None
    redirect_chain: list[RedirectHop] = Field(default_factory=list)
    chain_complete: bool = True
    incomplete_reason: str | None = None
    checked_at: str


class ForgottenPage(BaseModel):
    path: str
    url: str
    first_seen: str
    first_seen_year: int
    wayback_timestamp: str
    archive_url: str
    replay_url: str
    score: int
    score_reasons: list[str] = Field(default_factory=list)
    current: ForgottenPageCurrent | None


class TimelineStats(BaseModel):
    html_paths_seen: int
    paths_checked: int


class TimelineResponse(BaseModel):
    domain: DomainInfo
    generated_at: str
    years: YearsRange
    snapshots: list[Snapshot]
    forgotten_pages: list[ForgottenPage]
    stats: TimelineStats
    cache: CacheMeta


class StackPill(BaseModel):
    id: str
    label: str
    category: Literal["cdn", "server", "hosting", "framework", "cms", "platform"]
    evidence: str


class RedirectHop(BaseModel):
    url: str
    status: int


class SecurityHeadersPresence(BaseModel):
    hsts: bool
    csp: bool
    x_frame_options: bool
    x_content_type_options: bool
    referrer_policy: bool
    permissions_policy: bool


class HeadersResponse(BaseModel):
    domain: DomainInfo
    generated_at: str
    reachable: bool
    final_url: str | None
    redirect_chain: list[RedirectHop]
    status: int | None
    http_version: str | None
    response_ms: int | None
    pills: list[StackPill]
    security_headers: SecurityHeadersPresence
    public_headers: dict[str, str] = Field(default_factory=dict)
    cache: CacheMeta


class SummaryResponse(BaseModel):
    domain: DomainInfo
    first_cert_year: int | None
    first_snapshot_year: int | None
    subdomains_then: int | None
    subdomains_now: int | None
    by_bucket: dict[str, int] | None
    stack_labels: list[str]
    generated_at: str


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    time: str
    version: str
    cache_configuration: Literal["supabase", "memory"]
    cache_persistence: Literal["persistent", "process-local"]
    cache_health: Literal["ok", "degraded", "not_configured"] | None = None
