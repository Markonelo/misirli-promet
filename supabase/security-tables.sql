-- Run this once in the Supabase SQL Editor (Misirli Promet project).
-- Adds two admin-only tables used by the hardened admin:
--   1) login_attempts — shared brute-force lockout across serverless instances
--   2) admin_log      — change history (what was added/edited/deleted and when)
-- Both have RLS enabled with NO policies, so the public (publishable/anon) key
-- cannot touch them; only the server secret key (service_role) can.

create table if not exists public.login_attempts (
  ip           text primary key,
  count        int not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.login_attempts enable row level security;
grant all on table public.login_attempts to service_role;

create table if not exists public.admin_log (
  id        uuid primary key default gen_random_uuid(),
  action    text not null,
  bike_slug text,
  bike_name text,
  at        timestamptz not null default now()
);
alter table public.admin_log enable row level security;
grant all on table public.admin_log to service_role;
create index if not exists admin_log_at_idx on public.admin_log (at desc);
