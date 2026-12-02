-- Moodtape usage log, used to rate-limit the features that cost money (Claude and Spotify).
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Each check-in, playlist or Spotify save adds one row. The server counts a user's recent
-- rows before doing the work. Users can add and read their own rows, but can't change or
-- delete them, so they can't reset their own limits.

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('check_in', 'check_in_result', 'playlist', 'spotify_save')),
  created_at timestamptz not null default now()
);

create index if not exists usage_events_user_kind_time
  on public.usage_events (user_id, kind, created_at desc);

-- Signed-in users only; no update or delete for anyone through the API.
grant select, insert on public.usage_events to authenticated;
grant select, insert, delete on public.usage_events to service_role;
revoke all on public.usage_events from anon;

alter table public.usage_events enable row level security;

drop policy if exists "Users read their own usage" on public.usage_events;
create policy "Users read their own usage" on public.usage_events
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users log their own usage" on public.usage_events;
create policy "Users log their own usage" on public.usage_events
  for insert to authenticated
  with check ((select auth.uid()) = user_id and created_at >= now() - interval '1 minute');
