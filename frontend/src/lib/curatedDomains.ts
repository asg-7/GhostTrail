export type DomainCategory = "infrastructure" | "reference" | "ai" | "commerce";

export interface CuratedDomainEntry {
  host: string;
  category: DomainCategory;
  note: string;
}

export const DOMAIN_CATEGORIES: { key: DomainCategory | "all"; label: string }[] = [
  { key: "all", label: "All domains" },
  { key: "infrastructure", label: "Infrastructure" },
  { key: "reference", label: "Reference & media" },
  { key: "ai", label: "AI & research" },
  { key: "commerce", label: "Commerce & apps" },
];

export const CURATED_DOMAINS: CuratedDomainEntry[] = [
  { host: "github.com", category: "infrastructure", note: "Developer platform & code hosting" },
  { host: "vercel.com", category: "infrastructure", note: "Frontend cloud & edge network" },
  { host: "cloudflare.com", category: "infrastructure", note: "Edge DNS & reverse-proxy fabric" },
  { host: "stripe.com", category: "infrastructure", note: "Online payments API infrastructure" },
  { host: "supabase.com", category: "infrastructure", note: "Managed Postgres & developer backend" },
  { host: "linear.app", category: "infrastructure", note: "Software issue & roadmap workspace" },
  { host: "wikipedia.org", category: "reference", note: "Collaborative encyclopedia & wiki mirror" },
  { host: "archive.org", category: "reference", note: "Internet Archive web preservation hub" },
  { host: "mozilla.org", category: "reference", note: "Open web browser & standards org" },
  { host: "nytimes.com", category: "reference", note: "News publishing & digital editions" },
  { host: "bbc.co.uk", category: "reference", note: "Public broadcast & archive portal" },
  { host: "arxiv.org", category: "reference", note: "Open scientific preprint repository" },
  { host: "openai.com", category: "ai", note: "AI research & model platform" },
  { host: "anthropic.com", category: "ai", note: "AI safety & Claude platform" },
  { host: "huggingface.co", category: "ai", note: "Open model weights & datasets hub" },
  { host: "deepmind.google", category: "ai", note: "Research labs & scientific AI" },
  { host: "swiggy.com", category: "commerce", note: "On-demand delivery & storefront" },
  { host: "zomato.com", category: "commerce", note: "Restaurant discovery & ordering" },
  { host: "shopify.com", category: "commerce", note: "Merchant storefronts & checkout" },
  { host: "spotify.com", category: "commerce", note: "Audio streaming & creator tools" },
  { host: "airbnb.com", category: "commerce", note: "Travel marketplace & listings" },
  { host: "adyen.com", category: "commerce", note: "Global enterprise payment gateway" },
];

export const CURATED_COMPARISONS: { a: string; b: string; note: string }[] = [
  { a: "github.com", b: "vercel.com", note: "Code hosting vs edge frontend cloud" },
  { a: "swiggy.com", b: "zomato.com", note: "Parallel consumer delivery footprints" },
  { a: "openai.com", b: "anthropic.com", note: "AI platform domain evolution" },
  { a: "stripe.com", b: "adyen.com", note: "Payment infrastructure timelines" },
];
