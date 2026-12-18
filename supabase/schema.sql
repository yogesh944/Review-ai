-- BizReviews multi-tenant SaaS database schema for Supabase (Postgres)
-- Run this in the Supabase SQL Editor or via Supabase CLI migrations.

create extension if not exists pgcrypto;

-- 1. Brand / User Profiles linked 1:1 with Supabase Auth (auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  avatar_url text,
  auth_provider text not null default 'email' check (auth_provider in ('google', 'email')),
  brand_name text,
  brand_category text,
  city text,
  country text,
  role text not null default 'brand' check (role in ('brand', 'superadmin')),
  onboarding_completed boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  plan_status text not null default 'unpaid' check (plan_status in ('unpaid', 'active', 'comped', 'expired', 'cancelled')),
  plan_tier text check (plan_tier is null or plan_tier in (
    'silver_1m', 'silver_6m', 'silver_1y', 'silver_2y',
    'gold_1m', 'gold_6m', 'gold_1y', 'gold_2y',
    'platinum_1m', 'platinum_6m', 'platinum_1y', 'platinum_2y',
    'monthly_1m', 'half_yearly_6m', 'annual_1y'
  )),
  plan_expires_at timestamptz,
  paid_at timestamptz,
  razorpay_customer_id text
);

-- 2. Stores table (1 store on Silver/Gold; up to 5 stores on Platinum)
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  slug text unique not null,
  name text not null,
  category text not null,
  city text,
  google_place_id text not null,
  whatsapp_number text,
  logo_url text,
  accent_color text default '#4a6fdc',
  keywords text[] default '{}',
  monthly_quota int default 500,
  created_at timestamptz default now()
);

-- 3. Customer scan / suggest / copy / whatsapp events
create table if not exists public.events (
  id bigserial primary key,
  store_id uuid references public.stores(id) on delete cascade,
  type text check (type in ('scan', 'suggest', 'copy', 'whatsapp')),
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  created_at timestamptz default now()
);

-- 4. Recent AI suggestions to avoid repetition
create table if not exists public.recent_suggestions (
  id bigserial primary key,
  store_id uuid references public.stores(id) on delete cascade,
  text text not null,
  created_at timestamptz default now()
);

-- 5. Razorpay payment & subscription entitlement ledger
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_tier text not null check (plan_tier in (
    'silver_1m', 'silver_6m', 'silver_1y', 'silver_2y',
    'gold_1m', 'gold_6m', 'gold_1y', 'gold_2y',
    'platinum_1m', 'platinum_6m', 'platinum_1y', 'platinum_2y',
    'monthly_1m', 'half_yearly_6m', 'annual_1y'
  )),
  amount_paise int not null check (amount_paise > 0),
  currency text not null default 'INR',
  duration_days int not null check (duration_days > 0),
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  status text not null default 'created' check (status in ('created', 'captured', 'failed', 'refunded')),
  signature_verified boolean not null default false,
  verified_via text,
  granted_from timestamptz,
  granted_until timestamptz,
  error_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe incremental migrations for existing projects
alter table public.profiles add column if not exists plan_status text not null default 'unpaid';
alter table public.profiles add column if not exists plan_tier text;
alter table public.profiles add column if not exists plan_expires_at timestamptz;
alter table public.profiles add column if not exists paid_at timestamptz;
alter table public.profiles add column if not exists razorpay_customer_id text;

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'profiles_plan_status_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles drop constraint profiles_plan_status_check;
  end if;
  alter table public.profiles
    add constraint profiles_plan_status_check
    check (plan_status in ('unpaid', 'active', 'comped', 'expired', 'cancelled'));

  if exists (
    select 1 from pg_constraint
    where conname = 'profiles_plan_tier_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles drop constraint profiles_plan_tier_check;
  end if;
  alter table public.profiles
    add constraint profiles_plan_tier_check
    check (plan_tier is null or plan_tier in (
      'silver_1m', 'silver_6m', 'silver_1y', 'silver_2y',
      'gold_1m', 'gold_6m', 'gold_1y', 'gold_2y',
      'platinum_1m', 'platinum_6m', 'platinum_1y', 'platinum_2y',
      'monthly_1m', 'half_yearly_6m', 'annual_1y'
    ));

  if exists (
    select 1 from pg_constraint
    where conname = 'payments_plan_tier_check' and conrelid = 'public.payments'::regclass
  ) then
    alter table public.payments drop constraint payments_plan_tier_check;
  end if;
  alter table public.payments
    add constraint payments_plan_tier_check
    check (plan_tier in (
      'silver_1m', 'silver_6m', 'silver_1y', 'silver_2y',
      'gold_1m', 'gold_6m', 'gold_1y', 'gold_2y',
      'platinum_1m', 'platinum_6m', 'platinum_1y', 'platinum_2y',
      'monthly_1m', 'half_yearly_6m', 'annual_1y'
    ));
end $$;

alter table public.stores add column if not exists whatsapp_number text;
alter table public.stores
  add column if not exists owner_id uuid references public.profiles(id) on delete cascade;

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'events_type_check' and conrelid = 'public.events'::regclass
  ) then
    alter table public.events drop constraint events_type_check;
  end if;
  alter table public.events
    add constraint events_type_check check (type in ('scan', 'suggest', 'copy', 'whatsapp'));
end $$;

-- Automatically create a locked-down 'brand' profile row whenever a user registers via Google or Email.
-- Never accepts role metadata from client sign-up payloads.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_provider text;
  v_full_name text;
  v_avatar_url text;
begin
  v_provider := case
    when coalesce(new.raw_app_meta_data->>'provider', '') = 'google' then 'google'
    else 'email'
  end;

  v_full_name := nullif(trim(coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    ''
  )), '');

  v_avatar_url := nullif(trim(coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture',
    ''
  )), '');

  insert into public.profiles (id, email, full_name, avatar_url, auth_provider, role)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    v_full_name,
    v_avatar_url,
    v_provider,
    'brand'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        auth_provider = excluded.auth_provider;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomically enforce membership store cap (1 store on Silver/Gold; 5 stores on Platinum/superadmin).
-- Legacy unassigned stores with owner_id is null continue working seamlessly.
create or replace function public.enforce_one_store_per_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_count int;
  v_plan_tier text;
  v_role text;
  v_max_stores int;
begin
  if new.owner_id is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.owner_id::text));

  select p.plan_tier, p.role
  into v_plan_tier, v_role
  from public.profiles p
  where p.id = new.owner_id;

  v_max_stores := case
    when v_role = 'superadmin' or coalesce(v_plan_tier, '') like 'platinum\_%' escape '\' then 5
    else 1
  end;

  select count(*) into v_existing_count
  from public.stores
  where owner_id = new.owner_id
    and (tg_op = 'INSERT' or id <> new.id);

  if v_existing_count >= v_max_stores then
    raise exception 'Each account is limited to % store(s) on this membership.', v_max_stores
      using errcode = '23505', constraint = 'one_store_per_owner';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_one_store_per_owner on public.stores;
create trigger trg_enforce_one_store_per_owner
  before insert or update of owner_id on public.stores
  for each row execute function public.enforce_one_store_per_owner();

-- Indexes for multi-tenant store queries, super-admin filtering, quota checks, and analytics
create index if not exists idx_profiles_role_created
  on public.profiles (role, created_at desc);

create index if not exists idx_profiles_category
  on public.profiles (brand_category);

create index if not exists idx_profiles_city
  on public.profiles (city);

create index if not exists idx_stores_owner_created
  on public.stores (owner_id, created_at desc);

create index if not exists idx_events_store_type_created
  on public.events (store_id, type, created_at desc);

create index if not exists idx_events_created_at
  on public.events (created_at desc);

create index if not exists idx_recent_suggestions_store_created
  on public.recent_suggestions (store_id, created_at desc, id desc);

create index if not exists idx_payments_user_created
  on public.payments (user_id, created_at desc);

create index if not exists idx_payments_status_created
  on public.payments (status, created_at desc);

-- Lock down direct browser/PostgREST access via RLS; server routes use authenticated SSR + service_role key
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.events enable row level security;
alter table public.recent_suggestions enable row level security;
alter table public.payments enable row level security;

-- Enable Supabase Realtime change streaming for live admin & super-admin dashboards
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
    ) then
      alter publication supabase_realtime add table public.profiles;
    end if;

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
