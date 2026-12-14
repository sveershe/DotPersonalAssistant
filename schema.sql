-- Starter schema. This one practice table exists so app.py runs and you
-- can confirm your database connection works end to end.
--
-- Replace this with the tables from your own ERD before you start on
-- your actual project. Keep the same habits: a SERIAL primary key,
-- NOT NULL where a value is required, CHECK constraints for simple
-- business rules, and foreign keys for any relationships between tables.
--
-- WARNING: running this file deletes the items table and every row in it.

create extension if not exists pgcrypto;

-- User settings and daily routines
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'UTC',
  usual_wake_time time,
  usual_sleep_time time,
  created_at timestamptz not null default now()
);

-- Calendar events: work, personal, appointments, and routines
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  event_type text not null default 'personal'
    check (event_type in ('work', 'personal', 'routine', 'appointment', 'errand')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text,
  meeting_url text,
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  is_flexible boolean not null default false,
  external_id text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- The user's own notes for a meeting or event
create table public.event_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  note text not null,
  created_at timestamptz not null default now()
);

-- AI summaries and ideas, kept separate from the user's notes
create table public.event_ai_briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  summary text not null,
  suggested_ideas jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Daily wearable data. Store summaries, not continuous heart-rate readings.
create table public.wearable_daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  metric_date date not null,
  resting_heart_rate integer,
  steps integer,
  active_minutes integer,
  sleep_minutes integer,
  sleep_quality text check (
    sleep_quality in ('poor', 'fair', 'good', 'unknown')
  ),
  data_source text,
  created_at timestamptz not null default now(),
  unique (user_id, metric_date)
);

-- Suggestions such as a walk, calming music, or sleep tips
create table public.wellbeing_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recommendation_date date not null default current_date,
  category text not null check (
    category in ('stress', 'movement', 'sleep')
  ),
  message text not null,
  status text not null default 'new'
    check (status in ('new', 'viewed', 'dismissed', 'done')),
  created_at timestamptz not null default now()
);

-- Meal plans that can be used to create grocery lists
create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_date date not null,
  meal_name text not null,
  ingredients jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_plan_id uuid references public.meal_plans(id) on delete set null,
  title text not null default 'Groceries',
  status text not null default 'draft'
    check (status in ('draft', 'ready', 'ordered')),
  created_at timestamptz not null default now()
);

create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  shopping_list_id uuid not null references public.shopping_lists(id) on delete cascade,
  item_name text not null,
  quantity text,
  checked boolean not null default false
);

-- Restaurant or other reservations
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  venue_name text not null,
  reservation_time timestamptz,
  party_size integer,
  status text not null default 'draft'
    check (status in ('draft', 'awaiting_approval', 'confirmed', 'cancelled')),
  external_confirmation_id text,
  created_at timestamptz not null default now()
);

-- Actions Dots proposes; require approval before executing
create table public.action_approvals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (
    action_type in (
      'meeting_change',
      'reservation',
      'grocery_order',
      'smart_home_change'
    )
  ),
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'completed')),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Users can only access their own rows
alter table public.profiles enable row level security;
alter table public.calendar_events enable row level security;
alter table public.event_notes enable row level security;
alter table public.event_ai_briefs enable row level security;
alter table public.wearable_daily_metrics enable row level security;
alter table public.wellbeing_recommendations enable row level security;
alter table public.meal_plans enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;
alter table public.reservations enable row level security;
alter table public.action_approvals enable row level security;

create policy "Users manage their own profile"
on public.profiles for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own calendar events"
on public.calendar_events for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own event notes"
on public.event_notes for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own AI briefs"
on public.event_ai_briefs for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own wearable metrics"
on public.wearable_daily_metrics for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own recommendations"
on public.wellbeing_recommendations for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own meal plans"
on public.meal_plans for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own shopping lists"
on public.shopping_lists for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own shopping items"
on public.shopping_list_items for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own reservations"
on public.reservations for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own approvals"
on public.action_approvals for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);