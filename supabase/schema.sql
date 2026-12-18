create table if not exists public.scan_cache (
  key         text primary key,                  -- e.g. 'certs:swiggy.com'
  kind        text not null check (kind in ('certs','timeline','headers')),
  host        text not null,
  payload     jsonb not null,
  fetched_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);

create index if not exists scan_cache_expires_idx on public.scan_cache (expires_at);
create index if not exists scan_cache_host_idx on public.scan_cache (host);

alter table public.scan_cache enable row level security;
-- No policies are created: the anon/public role has NO access.
-- The backend uses the service role key, which bypasses RLS.
