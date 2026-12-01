-- Moodtape database: journal entries and saved playlists, one row per item, owned by a user.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Row-level security makes every row visible and editable only by the user who owns it.
-- The app stores each item as JSON in `data`, mirroring what it keeps in the browser.

create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.saved_playlists (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Since May 2026, new Supabase projects don't expose new tables to the Data API automatically.
-- Signed-in users get access to the tables; row-level security below limits them to their own rows.
-- Signed-out visitors (anon) get nothing.
grant select, insert, update, delete on public.entries, public.saved_playlists to authenticated;
grant select, insert, update, delete on public.entries, public.saved_playlists to service_role;
revoke all on public.entries, public.saved_playlists from anon;

alter table public.entries enable row level security;
alter table public.saved_playlists enable row level security;

-- Entries: owners only.
drop policy if exists "Users read their own entries" on public.entries;
create policy "Users read their own entries" on public.entries
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add their own entries" on public.entries;
create policy "Users add their own entries" on public.entries
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users update their own entries" on public.entries;
create policy "Users update their own entries" on public.entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete their own entries" on public.entries;
create policy "Users delete their own entries" on public.entries
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Saved playlists: owners only.
drop policy if exists "Users read their own playlists" on public.saved_playlists;
create policy "Users read their own playlists" on public.saved_playlists
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add their own playlists" on public.saved_playlists;
create policy "Users add their own playlists" on public.saved_playlists
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users update their own playlists" on public.saved_playlists;
create policy "Users update their own playlists" on public.saved_playlists
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete their own playlists" on public.saved_playlists;
create policy "Users delete their own playlists" on public.saved_playlists
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Lets a signed-in user delete their own account. Their rows go with it (on delete cascade).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
