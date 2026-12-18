import type { ApiErrorBody, CertsResponse, ErrorCode, HeadersResponse, TimelineResponse } from "./types";

const DEFAULT_API_BASE = "http://localhost:8000";

export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE).replace(/\/+$/, "");
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly retryAfterS?: number;

  constructor(status: number, code: ErrorCode, message: string, retryAfterS?: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.retryAfterS = retryAfterS;
  }
}

async function fetchJson<T>(path: string, timeoutMs = 90_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(`${getApiBaseUrl()}${path}`, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!resp.ok) {
      let body: ApiErrorBody | null = null;
      try {
        body = (await resp.json()) as ApiErrorBody;
      } catch {
        // ignore JSON parse failure
      }
      const code = body?.error?.code ?? (resp.status === 504 ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE");
      const msg =
        body?.error?.message ??
        (resp.status === 504
          ? "The server timed out while fetching public records. Try again."
          : "Couldn't load this data right now.");
      throw new ApiClientError(resp.status, code, msg, body?.error?.retry_after_s);
    }

    return (await resp.json()) as T;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        504,
        "UPSTREAM_TIMEOUT",
        "Request timed out after 90 seconds. Please retry.",
      );
    }
    throw new ApiClientError(
      502,
      "UPSTREAM_UNAVAILABLE",
      "Couldn't reach the GhostTrail API right now. Please retry.",
    );
  } finally {
    clearTimeout(timer);
  }
}

export function fetchCerts(domain: string): Promise<CertsResponse> {
  return fetchJson<CertsResponse>(`/api/certs?domain=${encodeURIComponent(domain)}`);
}

export function fetchTimeline(domain: string): Promise<TimelineResponse> {
  return fetchJson<TimelineResponse>(`/api/timeline?domain=${encodeURIComponent(domain)}`);
}

export function fetchHeaders(domain: string): Promise<HeadersResponse> {
  return fetchJson<HeadersResponse>(`/api/headers?domain=${encodeURIComponent(domain)}`);
}
