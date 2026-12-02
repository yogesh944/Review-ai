-- ReviewHelper database schema for Supabase (Postgres)
-- Run this in the Supabase SQL Editor or via Supabase CLI migrations.

create extension if not exists pgcrypto;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text not null,
  city text,
  google_place_id text not null,
  logo_url text,
  accent_color text default '#2563eb',
  keywords text[] default '{}',
  monthly_quota int default 500,
  created_at timestamptz default now()
);

create table if not exists public.events (
  id bigserial primary key,
  store_id uuid references public.stores(id) on delete cascade,
  type text check (type in ('scan', 'suggest', 'copy')),
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  created_at timestamptz default now()
);

create table if not exists public.recent_suggestions (
  id bigserial primary key,
  store_id uuid references public.stores(id) on delete cascade,
  text text not null,
  created_at timestamptz default now()
);

-- Indexes for quota checks, 30-day analytics, and recent suggestion lookups
create index if not exists idx_events_store_type_created
  on public.events (store_id, type, created_at desc);

create index if not exists idx_events_created_at
  on public.events (created_at desc);

create index if not exists idx_recent_suggestions_store_created
  on public.recent_suggestions (store_id, created_at desc, id desc);

-- Lock down direct client access via RLS; server uses service_role key only
alter table public.stores enable row level security;
alter table public.events enable row level security;
alter table public.recent_suggestions enable row level security;

-- Enable Supabase Realtime change streaming for live admin dashboard updates
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stores'
    ) then
      alter publication supabase_realtime add table public.stores;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
    ) then
      alter publication supabase_realtime add table public.events;
    end if;
  end if;
end $$;
