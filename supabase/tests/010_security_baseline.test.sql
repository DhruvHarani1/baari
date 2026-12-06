begin;
select plan(6);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'every public table has row-level security enabled');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
     and table_name in ('queues', 'tokens', 'token_events') and privilege_type in ('INSERT', 'UPDATE', 'DELETE')),
  0, 'clients cannot write queues, tokens or token events directly');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
     and table_name in ('notification_outbox', 'queue_action_requests')),
  0, 'clients have no access to the notification outbox or idempotency log');

select is(
  (select count(*)::int from information_schema.routine_privileges
   where routine_schema = 'public' and grantee = 'anon'
     and routine_name not in ('get_public_token_status', 'get_clinic_page', 'get_display')),
  0, 'anon can call only the public tracking and clinic-page functions');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)),
  0, 'every SECURITY DEFINER function pins search_path');

select tests.login_anon();
select throws_ok($$ select count(*) from public.tokens $$, '42501', null,
                 'anon cannot read tokens');

select * from finish();
rollback;
