const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatWaybackDate(ts: string): string {
  if (ts.length >= 8) {
    const year = ts.slice(0, 4);
    const mIdx = Number(ts.slice(4, 6)) - 1;
    const day = Number(ts.slice(6, 8));
    if (mIdx >= 0 && mIdx < 12 && day >= 1 && day <= 31) {
      return `${day} ${MONTHS[mIdx]} ${year}`;
    }
  }
  return ts.slice(0, 4) || "Unknown date";
}

export function formatIsoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

export function getSiteHost(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return url.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}
