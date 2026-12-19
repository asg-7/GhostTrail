export type Bucket =
  | "root"
  | "customer"
  | "internal"
  | "infra"
  | "ghost"
  | "other";

export type NonRootBucket = Exclude<Bucket, "root">;

export interface DomainInfo {
  input: string;
  host: string;
  registrable: string;
  display: string;
}

export interface CacheMeta {
  hit: boolean;
  fetched_at: string;
  expires_at: string;
  stale: boolean;
}

export type ErrorCode =
  | "INVALID_DOMAIN"
  | "BLOCKED_DOMAIN"
  | "RATE_LIMITED"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_BAD_DATA"
  | "NOT_CACHED"
  | "INTERNAL";

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    retry_after_s?: number;
    detail?: string;
  };
}

export interface CertNode {
  id: string;
  fqdn: string;
  label: string;
  parent: string | null;
  bucket: Bucket;
  first_seen: string;
  first_seen_year: number;
  last_not_after: string;
  cert_count: number;
  issuers: string[];
  resolves: boolean | null;
  status: "active" | "ghost" | "unknown";
  first_cert_id: number | null;
  has_wildcard_cert: boolean;
  evidence_origin?: "direct" | "descendant_inferred" | "none" | null;
}

export interface CertsResponse {
  domain: DomainInfo;
  generated_at: string;
  source: "crtsh" | "certspotter" | "crtsh_pg";
  truncated: boolean;
  total_certs_seen: number;
  total_names_seen: number;
  dns_wildcard: boolean;
  years: { first: number | null; last: number };
  summary: {
    total_subdomains: number;
    by_bucket: Record<NonRootBucket, number>;
    cumulative_by_year: { year: number; count: number }[];
    top_issuers: { name: string; count: number }[];
    wildcard_hosts: string[];
  };
  nodes: CertNode[];
  omitted: { count: number; by_bucket: Record<string, number> };
  cache: CacheMeta;
}

export interface Snapshot {
  year: number;
  timestamp: string;
  original: string;
  statuscode: 200;
  digest?: string | null;
  replay_url: string;
  archive_url: string;
}

export type PageState = "alive" | "redirected" | "gone" | "blocked" | "error";

export interface ForgottenPageCurrent {
  state: PageState;
  status: number | null;
  location: string | null;
  final_url?: string | null;
  redirect_chain?: { url: string; status: number }[];
  chain_complete?: boolean;
  incomplete_reason?: string | null;
  checked_at: string;
}

export interface ForgottenPage {
  path: string;
  url: string;
  first_seen: string;
  first_seen_year: number;
  wayback_timestamp: string;
  archive_url: string;
  replay_url: string;
  score: number;
  score_reasons?: string[];
  current: ForgottenPageCurrent | null;
}

export interface TimelineResponse {
  domain: DomainInfo;
  generated_at: string;
  years: { first: number | null; last: number };
  snapshots: Snapshot[];
  forgotten_pages: ForgottenPage[];
  stats: { html_paths_seen: number; paths_checked: number };
  cache: CacheMeta;
}

export interface StackPill {
  id: string;
  label: string;
  category: "cdn" | "server" | "hosting" | "framework" | "cms" | "platform";
  evidence: string;
}

export interface HeadersResponse {
  domain: DomainInfo;
  generated_at: string;
  reachable: boolean;
  final_url: string | null;
  redirect_chain: { url: string; status: number }[];
  status: number | null;
  http_version: string | null;
  response_ms: number | null;
  pills: StackPill[];
  security_headers: {
    hsts: boolean;
    csp: boolean;
    x_frame_options: boolean;
    x_content_type_options: boolean;
    referrer_policy: boolean;
    permissions_policy: boolean;
  };
  public_headers: Record<string, string>;
  cache: CacheMeta;
}

export interface SummaryResponse {
  domain: DomainInfo;
  first_cert_year: number | null;
  first_snapshot_year: number | null;
  subdomains_then: number | null;
  subdomains_now: number | null;
  by_bucket: Record<string, number> | null;
  stack_labels: string[];
  generated_at: string;
}
