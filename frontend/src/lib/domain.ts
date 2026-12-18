const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const LABEL_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const HEX_OR_DEC_IP_RE = /^(0x[0-9a-f]+|\d+|0[0-7]+)$/i;
const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

const RESERVED_SUFFIXES = [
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
];

export const INVALID_DOMAIN_COPY =
  "That doesn't look like a public domain. Try something like swiggy.com.";
export const PRIVATE_DOMAIN_COPY =
  "GhostTrail only looks at public domains — not IP addresses or private networks.";

export interface ClientDomainResult {
  ok: true;
  host: string;
}

export interface ClientDomainError {
  ok: false;
  code: "INVALID_DOMAIN";
  message: string;
}

function looksLikeIpLiteral(candidate: string): boolean {
  const stripped = candidate.replace(/^\[|\]$/g, "");
  if (IPV4_RE.test(stripped)) return true;
  if (stripped.includes(":")) return true;
  if (HEX_OR_DEC_IP_RE.test(stripped)) return true;
  const parts = stripped.split(".");
  if (parts.length >= 2 && parts.length <= 4 && parts.every((p) => HEX_OR_DEC_IP_RE.test(p))) {
    return true;
  }
  return false;
}

export function normalizeClientDomain(raw: string): ClientDomainResult | ClientDomainError {
  if (typeof raw !== "string" || raw.length > 300) {
    return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
  }

  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) {
    return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
  }

  cleaned = cleaned.replace(SCHEME_RE, "");
  for (const sep of ["/", "?", "#"]) {
    const idx = cleaned.indexOf(sep);
    if (idx !== -1) cleaned = cleaned.slice(0, idx);
  }

  const atIdx = cleaned.lastIndexOf("@");
  if (atIdx !== -1) {
    cleaned = cleaned.slice(atIdx + 1);
  }

  if (cleaned.startsWith("[") || (cleaned.match(/:/g)?.length ?? 0) > 1) {
    return { ok: false, code: "INVALID_DOMAIN", message: PRIVATE_DOMAIN_COPY };
  }

  const colonIdx = cleaned.lastIndexOf(":");
  if (colonIdx !== -1) {
    const portPart = cleaned.slice(colonIdx + 1);
    if (!/^\d+$/.test(portPart)) {
      return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
    }
    cleaned = cleaned.slice(0, colonIdx);
  }

  cleaned = cleaned.replace(/\.+$/, "");
  if (!cleaned) {
    return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
  }

  if (cleaned.startsWith("www.")) {
    cleaned = cleaned.slice(4);
  }

  if (
    !cleaned ||
    cleaned === "localhost" ||
    cleaned.endsWith(".localhost") ||
    looksLikeIpLiteral(cleaned)
  ) {
    return { ok: false, code: "INVALID_DOMAIN", message: PRIVATE_DOMAIN_COPY };
  }

  for (const suffix of RESERVED_SUFFIXES) {
    if (cleaned === suffix.slice(1) || cleaned.endsWith(suffix)) {
      return { ok: false, code: "INVALID_DOMAIN", message: PRIVATE_DOMAIN_COPY };
    }
  }

  if (cleaned.length > 253 || !cleaned.includes(".")) {
    return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
  }

  // Allow non-ASCII Unicode domains cleanly in the browser URL/API (backend applies IDNA)
  const hasNonAscii = /[^\x00-\x7f]/.test(cleaned);
  if (!hasNonAscii) {
    const labels = cleaned.split(".");
    if (!labels.every((l) => l.length >= 1 && l.length <= 63 && LABEL_RE.test(l))) {
      return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
    }
    const tld = labels[labels.length - 1];
    if (tld.length < 2 || /^\d+$/.test(tld)) {
      return { ok: false, code: "INVALID_DOMAIN", message: INVALID_DOMAIN_COPY };
    }
  }

  return { ok: true, host: cleaned };
}
