-- ─────────────────────────────────────────────────────────────────────────
-- Misirli Promet — motorcycles table for the self-service admin.
-- Mirrors the Motorcycle type in data/motorcycles.ts.
-- Run this once in the Supabase SQL Editor.
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.motorcycles (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        text not null,
  category    text not null default 'naked'
              check (category in ('naked','scooter','enduro','adventure','atv')),
  year        integer not null default extract(year from now())::int,
  short_desc  text not null default '',
  description text not null default '',
  variants    jsonb not null default '[]'::jsonb,   -- [{ "cc": 125, "price": 1790 }]
  images      jsonb not null default '[]'::jsonb,   -- ["/moto/.../1.webp", "https://.../x.webp"]
  colors      jsonb not null default '[]'::jsonb,   -- [{ "name","hex","image" }]
  features    jsonb not null default '[]'::jsonb,   -- ["LED светла", ...]
  featured    boolean not null default false,
  is_new      boolean not null default false,
  archived    boolean not null default false,       -- soft delete (recoverable)
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists motorcycles_active_idx
  on public.motorcycles (archived, sort_order, created_at);

-- Keep updated_at fresh on every change.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists motorcycles_touch on public.motorcycles;
create trigger motorcycles_touch
  before update on public.motorcycles
  for each row execute function public.touch_updated_at();

-- Row Level Security: the public (publishable key) may only READ live bikes.
-- All writes go through the website's server using the secret key, which
-- bypasses RLS — so the browser can never insert/update/delete.
alter table public.motorcycles enable row level security;

drop policy if exists "public reads live bikes" on public.motorcycles;
create policy "public reads live bikes"
  on public.motorcycles for select
  using (archived = false);

-- Expose the table to the API roles (project has auto-grant disabled).
grant all on table public.motorcycles to service_role;
grant select on table public.motorcycles to anon, authenticated;
