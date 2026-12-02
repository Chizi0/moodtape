-- Move the privileged part of "delete my account" out of the public API schema.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Deleting a row from auth.users needs elevated privileges (SECURITY DEFINER). That function
-- now lives in a `private` schema, which the Data API doesn't expose. The public
-- delete_my_account() the app calls is a plain SECURITY INVOKER wrapper around it. Either
-- way, it only ever deletes the account of the signed-in user calling it.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.delete_current_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function private.delete_current_user() from public, anon;
grant execute on function private.delete_current_user() to authenticated;

-- Replace the old public SECURITY DEFINER function with an invoker wrapper of the same name.
drop function if exists public.delete_my_account();

create function public.delete_my_account()
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.delete_current_user();
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
