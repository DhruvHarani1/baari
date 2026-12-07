begin;
select plan(6);
create function tests.today() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

select tests.set('owner', tests.create_user('+919800000601')::text);
select tests.set('acct', tests.create_user('+919800000602')::text);
select tests.set('nurse', tests.create_user('+919800000603')::text);
select tests.setup_clinic('z', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('z_org'), tests.uuid('acct'), 'accountant'),
  (tests.uuid('z_org'), tests.uuid('nurse'), 'nurse');

select tests.login_as(tests.uuid('owner'));
select tests.set('pt', (public.save_patient(tests.uuid('z_org'), '{"full_name": "Lata"}') ->> 'id'));
select tests.set('enc', (public.start_encounter(tests.uuid('z_clinic'), tests.uuid('pt'), tests.uuid('z_doctor')) ->> 'id'));
select public.save_encounter(tests.uuid('enc'), '{"diagnosis": "viral fever"}', true);

select is((public.get_hospital_analytics(tests.uuid('z_clinic'), tests.today() - 6, tests.today())
           -> 'totals' ->> 'consultations')::int, 1, 'owner sees consultation totals');
select is(jsonb_array_length(public.get_hospital_analytics(tests.uuid('z_clinic'), tests.today() - 6, tests.today()) -> 'daily'),
          7, 'one row per day');
select is(public.get_hospital_analytics(tests.uuid('z_clinic'), tests.today(), tests.today()) -> 'top_diagnoses' -> 0 ->> 'name',
          'Viral Fever', 'diagnoses grouped for the owner');

select tests.login_as(tests.uuid('acct'));
select is(public.get_hospital_analytics(tests.uuid('z_clinic'), tests.today(), tests.today()) -> 'top_diagnoses',
          'null'::jsonb, 'accountants get no diagnoses');
select tests.login_as(tests.uuid('nurse'));
select throws_ok(format('select public.get_hospital_analytics(%L, tests.today(), tests.today())', tests.get('z_clinic')),
                 'P0001', 'not_allowed', 'nurses cannot read analytics');
select tests.login_as(tests.uuid('owner'));
select throws_ok(format('select public.get_hospital_analytics(%L, tests.today(), tests.today() - 1)', tests.get('z_clinic')),
                 'P0001', 'invalid_input', 'range must be valid');

select * from finish();
rollback;
