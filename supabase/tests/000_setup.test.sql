-- Test helpers shared by all test files (files run in name order). Local/CI databases only.
create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Key/value stash that survives role switches inside one test transaction.
create or replace function tests.set(p_key text, p_value text) returns text
language sql as $$ select set_config('tests.' || p_key, p_value, true) $$;

create or replace function tests.get(p_key text) returns text
language sql stable as $$ select current_setting('tests.' || p_key) $$;

create or replace function tests.uuid(p_key text) returns uuid
language sql stable as $$ select current_setting('tests.' || p_key)::uuid $$;

create or replace function tests.create_user(p_phone text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, phone, phone_confirmed_at, created_at, updated_at)
  values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          ltrim(p_phone, '+'), now(), now(), now());
  return uid;
end;
$$;

-- Act as a signed-in user (role + JWT claims, as PostgREST does).
create or replace function tests.login_as(p_user uuid) returns void
language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
                     json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

create or replace function tests.login_anon() returns void
language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
end;
$$;

create or replace function tests.logout() returns void
language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- As the current user: add a person to book for.
create or replace function tests.add_person(p_name text) returns uuid
language plpgsql as $$
declare
  v_id uuid;
begin
  insert into public.patient_people (owner_profile_id, full_name) values (auth.uid(), p_name)
  returning id into v_id;
  return v_id;
end;
$$;

-- A verified clinic (owned by p_owner) with one doctor and an all-day session today.
-- Stashes org/clinic/doctor/session ids under the given prefix.
create or replace function tests.setup_clinic(p_prefix text, p_owner uuid, p_activate boolean default true)
returns void
language plpgsql as $$
declare
  r jsonb;
  v_doctor uuid;
  v_session uuid;
  v_dow int := extract(dow from (now() at time zone 'Asia/Kolkata'))::int;
begin
  perform tests.login_as(p_owner);
  r := public.create_organization(p_prefix || ' Clinic', 'clinic', '{}'::jsonb);
  perform tests.logout();
  if p_activate then
    update public.organizations set status = 'active' where id = (r ->> 'organization_id')::uuid;
  end if;
  insert into public.doctors (clinic_id, display_name)
  values ((r ->> 'clinic_id')::uuid, 'Dr. ' || p_prefix) returning id into v_doctor;
  insert into public.doctor_sessions (doctor_id, weekday, name, start_time, end_time,
                                      booking_opens_minutes_before)
  values (v_doctor, v_dow, 'All day', '00:00', '23:59:59', 1440) returning id into v_session;
  perform tests.set(p_prefix || '_org', r ->> 'organization_id');
  perform tests.set(p_prefix || '_clinic', r ->> 'clinic_id');
  perform tests.set(p_prefix || '_doctor', v_doctor::text);
  perform tests.set(p_prefix || '_session', v_session::text);
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

begin;
select plan(1);
select ok(true, 'test helpers installed');
select * from finish();
rollback;
