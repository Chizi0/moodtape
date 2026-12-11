-- Moodtape launch check: account isolation and account deletion.
-- Run in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Creates two throwaway users (A and B), then acts as each one through the same
-- database role and rules the app uses, and checks that:
--   • B can't read, change, delete, take over or forge A's data;
--   • B can't change or delete usage records (so limits can't be reset);
--   • signed-out visitors can't read anything or call delete_my_account;
--   • deleting A's account removes all of A's data and leaves B's alone.
-- It removes the test users at the end. If any check fails, it stops with
-- "FAILED: …" and everything it did is undone automatically.

do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  n int;
  failed text;
begin
  insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', user_a, 'authenticated', 'authenticated', 'isolation-test-a@moodtape.invalid', now(), now()),
    ('00000000-0000-0000-0000-000000000000', user_b, 'authenticated', 'authenticated', 'isolation-test-b@moodtape.invalid', now(), now());

  -- ---------- As user A: add some data ----------
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', user_a::text, true);
  execute 'set local role authenticated';
  insert into public.entries (id, data) values ('test-entry-a', '{"text":"A private"}');
  insert into public.saved_playlists (id, data) values ('test-playlist-a', '{"name":"A playlist"}');
  insert into public.usage_events (kind) values ('playlist');
  execute 'reset role';

  -- ---------- As user B ----------
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', user_b::text, true);
  execute 'set local role authenticated';

  insert into public.entries (id, data) values ('test-entry-b', '{"text":"B private"}');
  insert into public.usage_events (kind) values ('check_in');

  select count(*) into n from public.entries;
  if n <> 1 then raise exception 'FAILED: user B sees % entries; should see only their own 1', n; end if;

  select count(*) into n from public.saved_playlists;
  if n <> 0 then raise exception 'FAILED: user B can see another user''s saved playlist'; end if;

  select count(*) into n from public.usage_events;
  if n <> 1 then raise exception 'FAILED: user B sees % usage records; should see only their own 1', n; end if;

  update public.entries set data = '{"text":"hacked"}' where id = 'test-entry-a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAILED: user B changed user A''s entry'; end if;

  delete from public.entries where id = 'test-entry-a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAILED: user B deleted user A''s entry'; end if;

  begin
    insert into public.entries (user_id, id, data) values (user_a, 'forged', '{}');
    failed := 'FAILED: user B created an entry in user A''s name';
  exception when insufficient_privilege or check_violation then null;
  end;
  if failed is not null then raise exception '%', failed; end if;

  begin
    update public.entries set user_id = user_a where id = 'test-entry-b';
    get diagnostics n = row_count;
    if n > 0 then failed := 'FAILED: user B handed their entry to user A'; end if;
  exception when insufficient_privilege or check_violation then null;
  end;
  if failed is not null then raise exception '%', failed; end if;

  begin
    delete from public.usage_events;
    get diagnostics n = row_count;
    if n > 0 then failed := 'FAILED: user B deleted usage records (could reset their limits)'; end if;
  exception when insufficient_privilege then null;
  end;
  if failed is not null then raise exception '%', failed; end if;

  begin
    update public.usage_events set created_at = now() - interval '2 days';
    get diagnostics n = row_count;
    if n > 0 then failed := 'FAILED: user B changed usage records (could reset their limits)'; end if;
  exception when insufficient_privilege then null;
  end;
  if failed is not null then raise exception '%', failed; end if;

  execute 'reset role';

  -- ---------- As a signed-out visitor ----------
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
  begin
    select count(*) into n from public.entries;
    failed := 'FAILED: a signed-out visitor could read the entries table';
  exception when insufficient_privilege then null;
  end;
  if failed is not null then raise exception '%', failed; end if;
  begin
    perform public.delete_my_account();
    failed := 'FAILED: a signed-out visitor could call delete_my_account';
  exception when insufficient_privilege then null;
  end;
  if failed is not null then raise exception '%', failed; end if;
  execute 'reset role';

  -- ---------- User A deletes their account ----------
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', user_a::text, true);
  execute 'set local role authenticated';
  perform public.delete_my_account();
  execute 'reset role';

  select count(*) into n from auth.users where id = user_a;
  if n <> 0 then raise exception 'FAILED: user A''s account still exists after deletion'; end if;
  select (select count(*) from public.entries where user_id = user_a)
       + (select count(*) from public.saved_playlists where user_id = user_a)
       + (select count(*) from public.usage_events where user_id = user_a) into n;
  if n <> 0 then raise exception 'FAILED: % rows of user A''s data survived account deletion', n; end if;
  select count(*) into n from public.entries where user_id = user_b;
  if n <> 1 then raise exception 'FAILED: deleting user A affected user B''s data'; end if;

  -- ---------- Clean up ----------
  delete from auth.users where id = user_b;
end
$$;

select 'All 14 checks passed: accounts are isolated, limits can''t be reset, and deletion removes everything. Test users removed.' as result;
