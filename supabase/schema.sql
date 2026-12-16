-- Klank: Friends-only Supabase Auth + Translation & TTS Usage Tracking
-- Run this in your Supabase project's SQL Editor (or apply as a migration).

-- 1. Profiles table (1-to-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  native_lang text not null default 'en',
  monthly_translate_limit integer not null default 10000
    check (monthly_translate_limit >= 0),
  is_admin boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Monthly usage table (UTC calendar month "YYYY-MM")
create table if not exists public.monthly_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  translate_chars integer not null default 0 check (translate_chars >= 0),
  translate_requests integer not null default 0 check (translate_requests >= 0),
  tts_chars integer not null default 0 check (tts_chars >= 0),
  tts_requests integer not null default 0 check (tts_requests >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

-- Index for fast monthly global totals across all users
create index if not exists idx_monthly_usage_month
  on public.monthly_usage (month);

-- 3. Row-Level Security & least-privilege grants
alter table public.profiles enable row level security;
alter table public.monthly_usage enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.monthly_usage from anon, authenticated;

-- Authenticated users can read their own profile and update only display_name & native_lang.
-- Quota, active status, and admin flags are protected from client-side updates.
grant select on public.profiles to authenticated;
grant update (display_name, native_lang, updated_at) on public.profiles to authenticated;
grant select on public.monthly_usage to authenticated;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can view their own monthly usage" on public.monthly_usage;
create policy "Users can view their own monthly usage"
  on public.monthly_usage
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Automatically create a profile row whenever a user is invited/created in Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Server-only RPC: atomically check & reserve translation quota
create or replace function public.reserve_translation_quota(
  p_user_id uuid,
  p_month text,
  p_chars integer,
  p_global_cap integer
)
returns table (
  status text,
  user_used integer,
  user_limit integer,
  global_used integer,
  global_cap integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_limit integer;
  v_is_active boolean;
  v_user_used integer;
  v_global_used integer;
begin
  if p_chars <= 0 then
    raise exception 'p_chars must be positive';
  end if;

  -- Serialize concurrent quota checks for the same month
  perform pg_advisory_xact_lock(hashtext('klank_quota_' || p_month));

  -- Ensure profile row exists
  insert into public.profiles (id)
  values (p_user_id)
  on conflict (id) do nothing;

  select p.monthly_translate_limit, p.is_active
    into v_user_limit, v_is_active
  from public.profiles p
  where p.id = p_user_id;

  select coalesce(mu.translate_chars, 0)
    into v_user_used
  from public.monthly_usage mu
  where mu.user_id = p_user_id and mu.month = p_month;
  v_user_used := coalesce(v_user_used, 0);

  select coalesce(sum(mu.translate_chars), 0)::integer
    into v_global_used
  from public.monthly_usage mu
  where mu.month = p_month;

  if not coalesce(v_is_active, false) then
    return query select 'INACTIVE'::text, v_user_used, v_user_limit, v_global_used, p_global_cap;
    return;
  end if;

  if v_user_used + p_chars > v_user_limit then
    return query select 'USER_QUOTA_EXCEEDED'::text, v_user_used, v_user_limit, v_global_used, p_global_cap;
    return;
  end if;

  if v_global_used + p_chars > p_global_cap then
    return query select 'GLOBAL_QUOTA_EXCEEDED'::text, v_user_used, v_user_limit, v_global_used, p_global_cap;
    return;
  end if;

  insert into public.monthly_usage (user_id, month, translate_chars, translate_requests, updated_at)
  values (p_user_id, p_month, p_chars, 1, now())
  on conflict (user_id, month) do update
    set translate_chars = public.monthly_usage.translate_chars + excluded.translate_chars,
        translate_requests = public.monthly_usage.translate_requests + 1,
        updated_at = now();

  return query select
    'OK'::text,
    v_user_used + p_chars,
    v_user_limit,
    v_global_used + p_chars,
    p_global_cap;
end;
$$;

revoke all on function public.reserve_translation_quota(uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_translation_quota(uuid, text, integer, integer)
  to service_role;

-- 6. Server-only RPC: refund reserved translation quota if Google Translate fails
create or replace function public.refund_translation_quota(
  p_user_id uuid,
  p_month text,
  p_chars integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.monthly_usage
  set translate_chars = greatest(0, translate_chars - p_chars),
      translate_requests = greatest(0, translate_requests - 1),
      updated_at = now()
  where user_id = p_user_id and month = p_month;
end;
$$;

revoke all on function public.refund_translation_quota(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.refund_translation_quota(uuid, text, integer)
  to service_role;

-- 7. Server-only RPC: log TTS characters used
create or replace function public.record_tts_usage(
  p_user_id uuid,
  p_month text,
  p_chars integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_chars <= 0 then
    return;
  end if;

  insert into public.profiles (id)
  values (p_user_id)
  on conflict (id) do nothing;

  insert into public.monthly_usage (user_id, month, tts_chars, tts_requests, updated_at)
  values (p_user_id, p_month, p_chars, 1, now())
  on conflict (user_id, month) do update
    set tts_chars = public.monthly_usage.tts_chars + excluded.tts_chars,
        tts_requests = public.monthly_usage.tts_requests + 1,
        updated_at = now();
end;
$$;

revoke all on function public.record_tts_usage(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.record_tts_usage(uuid, text, integer)
  to service_role;
