-- APEX daily metrics (Stage 2, step 2.7): water, weight, sleep and mood, one row per person per day.
-- Run this once in the Supabase SQL Editor. It includes the security rules and the table
-- permissions, so no separate grants file is needed. It is safe to run more than once.

create table if not exists public.daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  weight_kg numeric(5, 1) check (weight_kg is null or weight_kg between 20 and 400),
  water_ml integer not null default 0 check (water_ml between 0 and 20000),
  sleep_hours numeric(3, 1) check (sleep_hours is null or sleep_hours between 0 and 24),
  mood smallint check (mood is null or mood between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

create index if not exists daily_metrics_user_day_idx on public.daily_metrics (user_id, day desc);

drop trigger if exists daily_metrics_set_updated_at on public.daily_metrics;
create trigger daily_metrics_set_updated_at
  before update on public.daily_metrics
  for each row execute function public.set_updated_at();

alter table public.daily_metrics enable row level security;

-- Logged-out visitors get nothing. Signed-in users get only what they need, on their own rows.
revoke all on public.daily_metrics from anon;
grant select, insert, update, delete on public.daily_metrics to authenticated;
grant all on public.daily_metrics to service_role;

drop policy if exists "daily_metrics_select_own" on public.daily_metrics;
create policy "daily_metrics_select_own" on public.daily_metrics
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "daily_metrics_insert_own" on public.daily_metrics;
create policy "daily_metrics_insert_own" on public.daily_metrics
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "daily_metrics_update_own" on public.daily_metrics;
create policy "daily_metrics_update_own" on public.daily_metrics
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "daily_metrics_delete_own" on public.daily_metrics;
create policy "daily_metrics_delete_own" on public.daily_metrics
  for delete to authenticated using (user_id = (select auth.uid()));
